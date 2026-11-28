import { describe, expect, test } from 'bun:test';
import { MAX_ASSISTANT_CHARS, MAX_MESSAGES } from '@portfolio/shared/limits';
import {
  CHAT_STREAM_PING,
  encodeChatEvent,
  type ChatStreamEvent,
} from '@portfolio/shared/chat-stream';
import type { ChatMessage } from '@/types';
import { ChatError, createChatClient, toApiMessages, type ChatReplyEvent } from './chat';

const msg = (role: 'user' | 'model', text: string, isError?: boolean): ChatMessage => ({
  role,
  text,
  timestamp: new Date(0),
  ...(isError ? { isError } : {}),
});

type Call = { url: string; init?: RequestInit };

const urlOf = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input));

const streamFetch = (chunks: Uint8Array[], failAfter = false) => {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: urlOf(input), init });
    let i = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (i < chunks.length) {
          controller.enqueue(chunks[i++]);
        } else if (failAfter) {
          controller.error(new Error('boom'));
        } else {
          controller.close();
        }
      },
    });
    return new Response(body, {
      status: 200,
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    });
  }) as unknown as typeof fetch;
  return { fn, calls };
};

const errorFetch = (status: number, body: string) =>
  (async () =>
    new Response(body, {
      status,
      headers: { 'content-type': 'application/json' },
    })) as unknown as typeof fetch;

const enc = (s: string) => new TextEncoder().encode(s);

const sse = (event: ChatStreamEvent) => enc(encodeChatEvent(event));

const doneEvent: ChatReplyEvent = { type: 'done', finishReason: 'stop', model: 'test/model' };

const collect = async (it: AsyncIterable<ChatReplyEvent>) => {
  const out: ChatReplyEvent[] = [];
  for await (const c of it) {
    out.push(c);
  }
  return out;
};

const failure = (it: AsyncIterable<ChatReplyEvent>) => collect(it).catch((e) => e);

describe('toApiMessages', () => {
  test('drops greeting, empty and error messages and maps fields', () => {
    const out = toApiMessages([
      msg('model', 'greeting'),
      msg('user', 'hi'),
      msg('model', ''),
      msg('model', 'oops', true),
      msg('model', 'hello'),
      msg('user', 'again'),
    ]);
    expect(out).toEqual([
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
      { role: 'user', content: 'again' },
    ]);
  });

  test('truncates long model messages', () => {
    const out = toApiMessages([
      msg('user', 'q'),
      msg('model', 'x'.repeat(2500)),
      msg('user', 'q2'),
    ]);
    expect(out[1]!.content.length).toBe(MAX_ASSISTANT_CHARS);
  });

  test('caps at MAX_MESSAGES, starting with user and ending with last user', () => {
    const history: ChatMessage[] = [];
    for (let i = 0; i < 15; i++) {
      history.push(msg('user', `u${i}`));
      history.push(msg('model', `m${i}`));
    }
    history.push(msg('user', 'last'));
    const out = toApiMessages(history);
    expect(out.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(out[0]!.role).toBe('user');
    expect(out[out.length - 1]).toEqual({ role: 'user', content: 'last' });
  });
});

describe('stream', () => {
  const history = [msg('model', 'greeting'), msg('user', 'hi')];

  test('posts the messages as JSON', async () => {
    const { fn, calls } = streamFetch([sse(doneEvent)]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    await collect(client.stream(history, new AbortController().signal));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('http://test/api/chat');
    expect(calls[0]!.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({
      messages: toApiMessages(history),
    });
  });

  test('asks for an event stream', async () => {
    const { fn, calls } = streamFetch([sse(doneEvent)]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    await collect(client.stream(history, new AbortController().signal));
    expect(new Headers(calls[0]!.init?.headers).get('accept')).toBe('text/event-stream');
  });

  test('yields delta and done events split across chunks', async () => {
    const wire =
      encodeChatEvent({ type: 'delta', text: 'Hel' }) +
      encodeChatEvent({ type: 'delta', text: 'lo' }) +
      encodeChatEvent(doneEvent);
    const { fn } = streamFetch([
      enc(wire.slice(0, 10)),
      enc(wire.slice(10, 40)),
      enc(wire.slice(40)),
    ]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    expect(await collect(client.stream(history, new AbortController().signal))).toEqual([
      { type: 'delta', text: 'Hel' },
      { type: 'delta', text: 'lo' },
      doneEvent,
    ]);
  });

  test('handles an event split inside a multibyte character', async () => {
    const bytes = sse({ type: 'delta', text: 'é' });
    const splitAt = bytes.indexOf(0xc3) + 1;
    const { fn } = streamFetch([bytes.slice(0, splitAt), bytes.slice(splitAt), sse(doneEvent)]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    expect(await collect(client.stream(history, new AbortController().signal))).toEqual([
      { type: 'delta', text: 'é' },
      doneEvent,
    ]);
  });

  test('ignores pings', async () => {
    const ping = CHAT_STREAM_PING;
    const { fn } = streamFetch([
      enc(ping),
      enc(ping + ping),
      sse({ type: 'delta', text: 'Hello' }),
      enc(ping),
      sse(doneEvent),
    ]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    expect(await collect(client.stream(history, new AbortController().signal))).toEqual([
      { type: 'delta', text: 'Hello' },
      doneEvent,
    ]);
  });
});

describe('errors', () => {
  const history = [msg('user', 'hi')];
  const cases = [
    [400, 'INVALID_INPUT'],
    [429, 'RATE_LIMITED'],
    [502, 'UPSTREAM_ERROR'],
  ] as const;

  for (const [status, code] of cases) {
    test(`${status} maps to ${code}`, async () => {
      const client = createChatClient({
        baseUrl: 'http://test',
        fetch: errorFetch(status, JSON.stringify({ error: code })),
      });
      const err = await failure(client.stream(history, new AbortController().signal));
      expect(err).toBeInstanceOf(ChatError);
      expect(err.code).toBe(code);
    });
  }

  test('unparseable error body maps to UPSTREAM_ERROR', async () => {
    const client = createChatClient({
      baseUrl: 'http://test',
      fetch: errorFetch(500, 'not json'),
    });
    const err = await failure(client.stream(history, new AbortController().signal));
    expect(err).toBeInstanceOf(ChatError);
    expect(err.code).toBe('UPSTREAM_ERROR');
  });

  test('rejecting fetch maps to UPSTREAM_ERROR', async () => {
    const client = createChatClient({
      baseUrl: 'http://test',
      fetch: (async () => {
        throw new TypeError('network');
      }) as unknown as typeof fetch,
    });
    const err = await failure(client.stream(history, new AbortController().signal));
    expect(err).toBeInstanceOf(ChatError);
    expect(err.code).toBe('UPSTREAM_ERROR');
  });

  test('body error after a chunk yields the chunk then throws', async () => {
    const { fn } = streamFetch([sse({ type: 'delta', text: 'part' })], true);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const got: ChatReplyEvent[] = [];
    let err: unknown;
    try {
      for await (const c of client.stream(history, new AbortController().signal)) {
        got.push(c);
      }
    } catch (e) {
      err = e;
    }
    expect(got).toEqual([{ type: 'delta', text: 'part' }]);
    expect(err).toBeInstanceOf(ChatError);
    expect((err as ChatError).code).toBe('UPSTREAM_ERROR');
  });

  test('body error after only pings throws without yielding', async () => {
    const { fn } = streamFetch([enc(CHAT_STREAM_PING)], true);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const got: ChatReplyEvent[] = [];
    let err: unknown;
    try {
      for await (const c of client.stream(history, new AbortController().signal)) {
        got.push(c);
      }
    } catch (e) {
      err = e;
    }
    expect(got).toEqual([]);
    expect(err).toBeInstanceOf(ChatError);
    expect((err as ChatError).code).toBe('UPSTREAM_ERROR');
  });

  test('a quota error event throws QUOTA_EXCEEDED with the reset time', async () => {
    const { fn } = streamFetch([
      sse({ type: 'error', error: 'QUOTA_EXCEEDED', resetsAt: 1795910400000 }),
    ]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    let err: unknown;
    try {
      for await (const _event of client.stream(history, new AbortController().signal)) {
        continue;
      }
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ChatError);
    expect((err as ChatError).code).toBe('QUOTA_EXCEEDED');
    expect((err as ChatError).resetsAt).toBe(1795910400000);
  });

  test('an error event throws UPSTREAM_ERROR after the text before it', async () => {
    const { fn } = streamFetch([
      sse({ type: 'delta', text: 'part' }),
      sse({ type: 'error', error: 'UPSTREAM_ERROR' }),
    ]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const got: ChatReplyEvent[] = [];
    let err: unknown;
    try {
      for await (const c of client.stream(history, new AbortController().signal)) {
        got.push(c);
      }
    } catch (e) {
      err = e;
    }
    expect(got).toEqual([{ type: 'delta', text: 'part' }]);
    expect(err).toBeInstanceOf(ChatError);
    expect((err as ChatError).code).toBe('UPSTREAM_ERROR');
  });

  test('a body that ends without done throws UPSTREAM_ERROR', async () => {
    const { fn } = streamFetch([sse({ type: 'delta', text: 'part' })]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const err = await failure(client.stream(history, new AbortController().signal));
    expect(err).toBeInstanceOf(ChatError);
    expect(err.code).toBe('UPSTREAM_ERROR');
  });
});
