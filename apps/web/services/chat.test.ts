import { describe, expect, test } from 'bun:test';
import { MAX_ASSISTANT_CHARS, MAX_MESSAGES, STREAM_HEARTBEAT } from '@portfolio/shared/limits';
import type { ChatMessage } from '@/types';
import { ChatError, createChatClient, toApiMessages } from './chat';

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
      headers: { 'content-type': 'text/plain; charset=utf-8' },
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

const collect = async (it: AsyncIterable<string>) => {
  const out: string[] = [];
  for await (const c of it) {
    out.push(c);
  }
  return out;
};

const failure = (it: AsyncIterable<string>) => collect(it).catch((e) => e);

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
    const { fn, calls } = streamFetch([enc('ok')]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    await collect(client.stream(history, new AbortController().signal));
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('http://test/api/chat');
    expect(calls[0]!.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({
      messages: toApiMessages(history),
    });
  });

  test('yields decoded chunks', async () => {
    const { fn } = streamFetch([enc('Hel'), enc('lo')]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    expect(await collect(client.stream(history, new AbortController().signal))).toEqual([
      'Hel',
      'lo',
    ]);
  });

  test('handles multibyte characters split across chunks', async () => {
    const { fn } = streamFetch([new Uint8Array([0xc3]), new Uint8Array([0xa9])]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const out = await collect(client.stream(history, new AbortController().signal));
    expect(out.join('')).toBe('é');
  });

  test('drops heartbeats and yields only text', async () => {
    const hb = STREAM_HEARTBEAT;
    const { fn } = streamFetch([enc(hb), enc(hb + hb), enc(`Hel${hb}`), enc('lo')]);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    expect(await collect(client.stream(history, new AbortController().signal))).toEqual([
      'Hel',
      'lo',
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
    const { fn } = streamFetch([enc('part')], true);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const got: string[] = [];
    let err: unknown;
    try {
      for await (const c of client.stream(history, new AbortController().signal)) {
        got.push(c);
      }
    } catch (e) {
      err = e;
    }
    expect(got).toEqual(['part']);
    expect(err).toBeInstanceOf(ChatError);
    expect((err as ChatError).code).toBe('UPSTREAM_ERROR');
  });

  test('body error after only heartbeats throws without yielding', async () => {
    const { fn } = streamFetch([enc(STREAM_HEARTBEAT)], true);
    const client = createChatClient({ baseUrl: 'http://test', fetch: fn });
    const got: string[] = [];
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
});
