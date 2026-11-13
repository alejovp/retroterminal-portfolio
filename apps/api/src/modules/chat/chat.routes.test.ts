import { describe, expect, test } from 'bun:test';
import { STREAM_HEARTBEAT } from '@portfolio/shared/limits';
import { createApp, type LogEntry } from '../../app';
import { createRateLimiter } from '../../shared/rate-limit/rate-limiter';
import type { ChatProvider } from './chat-provider';
import { createSessionRepository } from '../auth/session.repository';
import { createContentRepository } from '../content/content.repository';
import { createTestDb } from '../../db/test-db';

async function contentDeps() {
  const db = await createTestDb();
  return {
    content: createContentRepository(db),
    sessions: createSessionRepository(db, { credentialFingerprint: 'fp' }),
    authLimiter: createRateLimiter(),
    siteOrigin: 'https://site.dev',
  };
}

type Input = Parameters<ChatProvider['stream']>[0];

const stripHeartbeats = (text: string) => text.replaceAll(STREAM_HEARTBEAT, '');

const countHeartbeats = (text: string) => text.length - stripHeartbeats(text).length;

async function setup(
  behavior: (input: Input) => AsyncIterable<string> = async function* () {
    yield 'Hel';
    yield 'lo';
  },
  chatHeartbeatMs?: number,
) {
  const inputs: Input[] = [];
  const signals: AbortSignal[] = [];
  const logs: LogEntry[] = [];
  const provider: ChatProvider = {
    stream(input, signal) {
      inputs.push(input);
      signals.push(signal);
      return behavior(input);
    },
  };
  const app = createApp({
    provider,
    ...(await contentDeps()),
    knowledge: 'SECRET_KNOWLEDGE',
    allowedOrigins: ['https://site.dev'],
    limiter: createRateLimiter(),
    log: (e) => logs.push(e),
    ...(chatHeartbeatMs ? { chatHeartbeatMs } : {}),
  });
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://site.dev', ...headers },
      body: JSON.stringify(body),
    });
  return { app, inputs, signals, logs, post };
}

const valid = { messages: [{ role: 'user', content: 'SECRET_QUESTION' }] };

describe('chat routes', () => {
  test('streams text', async () => {
    const { post } = await setup();
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toStartWith('text/plain');
    expect(stripHeartbeats(await res.text())).toBe('Hello');
  });

  test('responds with a heartbeat before the provider sends anything', async () => {
    let release!: () => void;
    const released = new Promise<void>((r) => (release = r));
    const { post } = await setup(async function* () {
      await released;
      yield 'late';
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe(STREAM_HEARTBEAT);
    release();
    let rest = '';
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      rest += new TextDecoder().decode(chunk.value);
    }
    expect(stripHeartbeats(rest)).toBe('late');
  });

  test('keeps sending heartbeats while the provider is silent', async () => {
    const { post, logs } = await setup(async function* () {
      await new Promise((r) => setTimeout(r, 60));
      yield 'done';
    }, 10);
    const text = await (await post(valid)).text();
    expect(countHeartbeats(text)).toBeGreaterThanOrEqual(3);
    expect(stripHeartbeats(text)).toBe('done');
    expect(logs[0]!.status).toBe(200);
    expect('empty' in logs[0]!).toBe(false);
  });

  test('a reply with text is not flagged empty', async () => {
    const { post, logs } = await setup();
    await (await post(valid)).text();
    expect(logs.length).toBe(1);
    expect('empty' in logs[0]!).toBe(false);
  });

  test('a reply with no text is logged as empty', async () => {
    const { post, logs } = await setup(async function* () {});
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(stripHeartbeats(await res.text())).toBe('');
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
    expect(logs[0]!.empty).toBe(true);
  });

  test('passes system and messages to provider', async () => {
    const { post, inputs } = await setup();
    await (await post(valid)).text();
    expect(inputs[0]!.system).toContain('SECRET_KNOWLEDGE');
    expect(inputs[0]!.messages).toEqual(valid.messages as never);
  });

  test('invalid body', async () => {
    const { post, inputs } = await setup();
    const res = await post({ messages: [] });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
    expect(inputs.length).toBe(0);
  });

  test('rate limits', async () => {
    const { post } = await setup();
    const h = { 'X-Forwarded-For': '9.9.9.9' };
    for (let i = 0; i < 10; i++) {
      await (await post(valid, h)).text();
    }
    const res = await post(valid, h);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'RATE_LIMITED' });
    expect(res.headers.get('retry-after')).toBe('60');
  });

  test('uses last forwarded entry', async () => {
    const { post } = await setup();
    for (let i = 0; i < 10; i++) {
      await (await post(valid, { 'X-Forwarded-For': '1.1.1.1, 9.9.9.9' })).text();
    }
    const res = await post(valid, { 'X-Forwarded-For': '2.2.2.2, 9.9.9.9' });
    expect(res.status).toBe(429);
  });

  test('provider fails before first chunk', async () => {
    const { post, logs } = await setup(async function* () {
      yield* [];
      throw new Error('boom');
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    const failure = await res.text().then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(502);
    expect('empty' in logs[0]!).toBe(false);
  });

  test('provider fails mid-stream', async () => {
    const { post, logs } = await setup(async function* () {
      yield 'Hel';
      throw new Error('PROVIDER_SECRET_DETAIL');
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    await reader.read();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe('Hel');
    const failure = await reader.read().then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe('UPSTREAM_ERROR');
    expect(String((failure as Error).stack)).not.toContain('PROVIDER_SECRET_DETAIL');
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
  });

  test('malformed json', async () => {
    const { app, logs, inputs } = await setup();
    const res = await app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://site.dev' },
      body: '{not json',
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(400);
    expect(inputs.length).toBe(0);
  });

  test('oversized body', async () => {
    const { post, logs, inputs } = await setup();
    const res = await post({ messages: [{ role: 'user', content: 'x'.repeat(70 * 1024) }] });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(413);
    expect(inputs.length).toBe(0);
  });

  test('logs without content', async () => {
    const { post, logs } = await setup();
    await (await post(valid)).text();
    const json = JSON.stringify(logs);
    expect(json).not.toContain('SECRET_QUESTION');
    expect(json).not.toContain('SECRET_KNOWLEDGE');
    expect(logs[0]!.status).toBe(200);
    expect(typeof logs[0]!.latencyMs).toBe('number');
  });

  test('logs 400, 429 and 502', async () => {
    const bad = await setup();
    await bad.post({ messages: [] });
    expect(bad.logs[0]!.status).toBe(400);
    expect(typeof bad.logs[0]!.latencyMs).toBe('number');

    const limited = await setup();
    const h = { 'X-Forwarded-For': '9.9.9.9' };
    for (let i = 0; i < 11; i++) {
      await (await limited.post(valid, h)).text();
    }
    expect(limited.logs[10]!.status).toBe(429);
    expect(typeof limited.logs[10]!.latencyMs).toBe('number');

    const failing = await setup(async function* () {
      yield* [];
      throw new Error('boom');
    });
    await (await failing.post(valid)).text().catch(() => undefined);
    expect(failing.logs[0]!.status).toBe(502);
    expect(typeof failing.logs[0]!.latencyMs).toBe('number');
  });

  test('aborts provider when client disconnects before first chunk', async () => {
    let received: AbortSignal | undefined;
    let started!: () => void;
    const waiting = new Promise<void>((r) => (started = r));
    const inputs: Input[] = [];
    const app = createApp({
      provider: {
        stream(input, signal) {
          inputs.push(input);
          received = signal;
          return (async function* () {
            started();
            await new Promise<void>((resolve) =>
              signal.addEventListener('abort', () => resolve(), { once: true }),
            );
            yield 'late';
          })();
        },
      },
      knowledge: 'k',
      allowedOrigins: ['https://site.dev'],
      limiter: createRateLimiter(),
      ...(await contentDeps()),
    });
    const client = new AbortController();
    const pending = Promise.resolve(
      app.request('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(valid),
        signal: client.signal,
      }),
    ).catch(() => undefined);
    await waiting;
    expect(received!.aborted).toBe(false);
    client.abort();
    await pending;
    expect(received!.aborted).toBe(true);
  });

  test('unexpected error on chat is logged as 500 without its message', async () => {
    const logs: LogEntry[] = [];
    const app = createApp({
      provider: { stream: async function* () {} },
      knowledge: 'k',
      allowedOrigins: ['https://site.dev'],
      limiter: {
        check() {
          throw new Error('INTERNAL_DETAIL');
        },
        size: () => 0,
      },
      ...(await contentDeps()),
      log: (e) => logs.push(e),
    });
    const res = await app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://site.dev' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
    });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('INTERNAL_DETAIL');
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(500);
    expect(JSON.stringify(logs)).not.toContain('INTERNAL_DETAIL');
  });

  test('an invalid or oversized body does not use up the rate limit', async () => {
    const { post } = await setup();
    const sameClient = { 'X-Forwarded-For': '7.7.7.7' };

    for (let attempt = 0; attempt < 10; attempt++) {
      const invalidResponse = await post({ messages: [] }, sameClient);
      expect(invalidResponse.status).toBe(400);
    }

    const oversizedResponse = await post(
      { messages: [{ role: 'user', content: 'x'.repeat(70 * 1024) }] },
      sameClient,
    );
    expect(oversizedResponse.status).toBe(413);

    const validResponse = await post(valid, sameClient);
    expect(validResponse.status).toBe(200);
    await validResponse.text();
  });

  test('a reply cancelled by the client is logged once', async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    const { post, logs } = await setup(async function* () {
      await released;
      yield 'late';
    });

    const res = await post(valid);
    const reader = res.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe(STREAM_HEARTBEAT);

    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
  });

  test('cancelling a reply aborts the provider', async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    const { post, signals } = await setup(async function* () {
      await released;
      yield 'late';
    });

    const res = await post(valid);
    const reader = res.body!.getReader();
    await reader.read();
    expect(signals.length).toBe(1);
    expect(signals[0]!.aborted).toBe(false);

    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(signals[0]!.aborted).toBe(true);
  });
});
