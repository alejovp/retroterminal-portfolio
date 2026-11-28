import { hc } from 'hono/client';
import type { AppType } from '@portfolio/api';
import {
  CHAT_ERROR_CODES,
  MAX_ASSISTANT_CHARS,
  MAX_MESSAGES,
  type ChatErrorCode,
} from '@portfolio/shared/limits';
import { createChatEventParser, type ChatStreamEvent } from '@portfolio/shared/chat-stream';
import type { ChatMessageInput } from '@portfolio/shared';
import type { ChatMessage } from '@/types';

export type ChatReplyEvent = Extract<ChatStreamEvent, { type: 'delta' | 'done' }>;

export class ChatError extends Error {
  code: ChatErrorCode;
  resetsAt: number | undefined;

  constructor(code: ChatErrorCode, resetsAt?: number) {
    super(code);
    this.name = 'ChatError';
    this.code = code;
    this.resetsAt = resetsAt;
  }
}

export function toApiMessages(history: ChatMessage[]): ChatMessageInput[] {
  const mapped: ChatMessageInput[] = history
    .filter((m) => !m.isError && m.text.length > 0)
    .map((m) =>
      m.role === 'model'
        ? { role: 'assistant', content: m.text.slice(0, MAX_ASSISTANT_CHARS) }
        : { role: 'user', content: m.text },
    );
  const firstUser = mapped.findIndex((m) => m.role === 'user');
  if (firstUser === -1) {
    return [];
  }
  let result = mapped.slice(firstUser);
  if (result.length > MAX_MESSAGES) {
    result = result.slice(result.length - MAX_MESSAGES);
    const start = result.findIndex((m) => m.role === 'user');
    result = start === -1 ? [] : result.slice(start);
  }
  return result;
}

async function readErrorCode(res: { json(): Promise<unknown> }): Promise<ChatErrorCode> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (CHAT_ERROR_CODES.includes(body.error as ChatErrorCode)) {
      return body.error as ChatErrorCode;
    }
  } catch {
    return 'UPSTREAM_ERROR';
  }
  return 'UPSTREAM_ERROR';
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export function createChatClient(opts: { baseUrl: string; fetch?: typeof fetch }) {
  const client = hc<AppType>(opts.baseUrl, opts.fetch ? { fetch: opts.fetch } : undefined);

  return {
    async *stream(history: ChatMessage[], signal: AbortSignal): AsyncIterable<ChatReplyEvent> {
      let res: Awaited<ReturnType<typeof client.chat.$post>>;
      try {
        res = await client.chat.$post(
          { json: { messages: toApiMessages(history) } },
          { headers: { Accept: 'text/event-stream' }, init: { signal } },
        );
      } catch (error) {
        if (isAbort(error)) {
          throw error;
        }
        throw new ChatError('UPSTREAM_ERROR');
      }

      if (!res.ok) {
        throw new ChatError(await readErrorCode(res));
      }
      if (!res.body) {
        throw new ChatError('UPSTREAM_ERROR');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const parser = createChatEventParser();

      try {
        while (true) {
          let chunk;
          try {
            chunk = await reader.read();
          } catch (error) {
            if (isAbort(error) || signal.aborted) {
              throw error;
            }
            throw new ChatError('UPSTREAM_ERROR');
          }

          let events: ChatStreamEvent[];

          if (chunk.done) {
            events = [...parser.push(decoder.decode()), ...parser.end()];
          } else {
            events = parser.push(decoder.decode(chunk.value, { stream: true }));
          }

          for (const event of events) {
            if (event.type === 'error' && event.error === 'QUOTA_EXCEEDED') {
              throw new ChatError('QUOTA_EXCEEDED', event.resetsAt);
            }

            if (event.type === 'error') {
              throw new ChatError('UPSTREAM_ERROR');
            }

            yield event;

            if (event.type === 'done') {
              return;
            }
          }

          if (chunk.done) {
            throw new ChatError('UPSTREAM_ERROR');
          }
        }
      } finally {
        reader.releaseLock();
      }
    },
  };
}

let defaultClient: ReturnType<typeof createChatClient> | undefined;

function getDefaultClient() {
  if (!defaultClient) {
    defaultClient = createChatClient({
      baseUrl: import.meta.env.VITE_API_URL || `${window.location.origin}/api`,
    });
  }
  return defaultClient;
}

export function streamChat(
  history: ChatMessage[],
  signal: AbortSignal,
): AsyncIterable<ChatReplyEvent> {
  return getDefaultClient().stream(history, signal);
}
