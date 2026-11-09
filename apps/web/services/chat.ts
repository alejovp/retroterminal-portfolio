import { hc } from 'hono/client';
import type { AppType } from '@portfolio/api';
import {
  MAX_ASSISTANT_CHARS,
  MAX_MESSAGES,
  type ChatErrorCode,
} from '@portfolio/shared/limits';
import type { ChatMessageInput } from '@portfolio/shared';
import type { ChatMessage } from '@/types';

export class ChatError extends Error {
  code: ChatErrorCode;

  constructor(code: ChatErrorCode) {
    super(code);
    this.name = 'ChatError';
    this.code = code;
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
  if (firstUser === -1) return [];
  let result = mapped.slice(firstUser);
  if (result.length > MAX_MESSAGES) {
    result = result.slice(result.length - MAX_MESSAGES);
    const start = result.findIndex((m) => m.role === 'user');
    result = start === -1 ? [] : result.slice(start);
  }
  return result;
}

const ERROR_CODES: ChatErrorCode[] = ['INVALID_INPUT', 'RATE_LIMITED', 'UPSTREAM_ERROR'];

async function readErrorCode(res: { json(): Promise<unknown> }): Promise<ChatErrorCode> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (ERROR_CODES.includes(body.error as ChatErrorCode)) {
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
    async wake(): Promise<void> {
      try {
        await client.api.health.$get();
      } catch {
        return;
      }
    },

    async *stream(history: ChatMessage[], signal: AbortSignal): AsyncIterable<string> {
      let res: Awaited<ReturnType<typeof client.api.chat.$post>>;
      try {
        res = await client.api.chat.$post(
          { json: { messages: toApiMessages(history) } },
          { init: { signal } },
        );
      } catch (error) {
        if (isAbort(error)) throw error;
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
      try {
        while (true) {
          let chunk: ReadableStreamReadResult<Uint8Array>;
          try {
            chunk = await reader.read();
          } catch (error) {
            if (isAbort(error) || signal.aborted) throw error;
            throw new ChatError('UPSTREAM_ERROR');
          }
          if (chunk.done) break;
          const text = decoder.decode(chunk.value, { stream: true });
          if (text) yield text;
        }
        const tail = decoder.decode();
        if (tail) yield tail;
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
      baseUrl: import.meta.env.VITE_API_URL || window.location.origin,
    });
  }
  return defaultClient;
}

export function wakeChatApi(): Promise<void> {
  return getDefaultClient().wake();
}

export function streamChat(history: ChatMessage[], signal: AbortSignal): AsyncIterable<string> {
  return getDefaultClient().stream(history, signal);
}
