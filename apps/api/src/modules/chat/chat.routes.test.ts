import { describe, expect, test } from 'bun:test';
import {
  CHAT_STREAM_PING,
  createChatEventParser,
  type ChatStreamEvent,
} from '@portfolio/shared/chat-stream';
import { createApp, type AppDeps, type LogEntry } from '../../app';
import { createRateLimiter } from '../../shared/rate-limit/rate-limiter';
import { ChatQuotaExceededError, type ChatProvider, type ChatStreamPart } from './chat-provider';
import { createSessionRepository } from '../auth/session.repository';
import { createContentRepository } from '../content/content.repository';
import { createTestDb } from '../../db/test-db';
import {
  createChatEventsRepository,
  type ChatEventsRepository,
} from '../stats/chat-events.repository';

async function contentDeps() {
  const db = await createTestDb();
  return {
    content: createContentRepository(db),
    sessions: createSessionRepository(db, { credentialFingerprint: 'fp' }),
    authLimiter: createRateLimiter(),
    siteOrigin: 'https://site.dev',
    chatEvents: createChatEventsRepository(db),
    github: {
      fetchCodeStats: async () => ({
        commits: 1,
        lastCommitAt: null,
        ciStatus: 'unknown' as const,
      }),
    },
  };
}

type Input = Parameters<ChatProvider['stream']>[0];

function parseEvents(body: string): ChatStreamEvent[] {
  const parser = createChatEventParser();

  return [...parser.push(body), ...parser.end()];
}

function replyText(events: ChatStreamEvent[]) {
  let text = '';

  for (const event of events) {
    if (event.type === 'delta') {
      text += event.text;
    }
  }

  return text;
}

const countPings = (body: string) => body.split(CHAT_STREAM_PING).length - 1;

const text = (value: string): ChatStreamPart => ({ type: 'text', text: value });

type SetupOptions = {
  chatHeartbeatMs?: number;
  now?: () => number;
  wrapChatEvents?: (repository: ChatEventsRepository) => ChatEventsRepository;
};

async function setup(
  behavior: (input: Input) => AsyncIterable<ChatStreamPart> = async function* () {
    yield text('Hel');
    yield text('lo');
  },
  options: SetupOptions = {},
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
  const recordings: Promise<void>[] = [];
  const baseDeps = await contentDeps();
  let chatEvents = baseDeps.chatEvents;

  if (options.wrapChatEvents) {
    chatEvents = options.wrapChatEvents(chatEvents);
  }

  const recordedChatEvents = chatEvents;
  const trackedChatEvents: ChatEventsRepository = {
    record(details) {
      const recording = recordedChatEvents.record(details);

      recordings.push(recording);

      return recording;
    },
    summarize: (now) => recordedChatEvents.summarize(now),
  };

  const deps: AppDeps = {
    provider,
    ...baseDeps,
    chatEvents: trackedChatEvents,
    knowledge: 'SECRET_KNOWLEDGE',
    allowedOrigins: ['https://site.dev'],
    limiter: createRateLimiter(),
    chatModelName: 'test-model',
    log: (e) => logs.push(e),
  };

  if (options.chatHeartbeatMs) {
    deps.chatHeartbeatMs = options.chatHeartbeatMs;
  }

  if (options.now) {
    deps.now = options.now;
  }

  const app = createApp(deps);
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://site.dev', ...headers },
      body: JSON.stringify(body),
    });
  return { app, inputs, signals, logs, post, chatEvents: baseDeps.chatEvents, recordings };
}

const valid = { messages: [{ role: 'user', content: 'SECRET_QUESTION' }] };

describe('chat routes', () => {
  test('streams text', async () => {
    const { post } = await setup();
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(replyText(parseEvents(await res.text()))).toBe('Hello');
  });

  test('responds with SSE and cache headers', async () => {
    const { post } = await setup();
    const res = await post(valid);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/event-stream; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache, no-transform');
    expect(res.headers.get('x-accel-buffering')).toBe('no');

    await res.text();
  });

  test('streams deltas then one done with the reply details', async () => {
    let currentTime = 1_000;
    const usage = {
      inputTokens: 1834,
      outputTokens: 412,
      reasoningTokens: 290,
      cachedInputTokens: 1500,
    };
    const { post } = await setup(
      async function* () {
        yield { type: 'model', model: 'served/model' };
        currentTime = 39_120;
        yield text('Hel');
        currentTime = 50_000;
        yield text('lo');
        yield { type: 'finish', reason: 'stop' };
        yield { type: 'usage', usage };
      },
      { now: () => currentTime },
    );

    const events = parseEvents(await (await post(valid)).text());

    expect(events).toEqual([
      { type: 'delta', text: 'Hel' },
      { type: 'delta', text: 'lo' },
      { type: 'done', finishReason: 'stop', model: 'served/model', thinkingMs: 38_120, usage },
    ]);
  });

  test('done falls back to the configured model and leaves out what was not reported', async () => {
    const { post } = await setup(async function* () {
      yield text('Hello');
    });

    const events = parseEvents(await (await post(valid)).text());

    expect(events.length).toBe(2);
    expect(events[1]).toEqual({
      type: 'done',
      finishReason: 'other',
      model: 'test-model',
      thinkingMs: expect.any(Number),
    });
  });

  test('done without text has no thinking time', async () => {
    const { post } = await setup(async function* () {
      yield { type: 'model', model: 'served/model' };
      yield { type: 'finish', reason: 'stop' };
    });

    const events = parseEvents(await (await post(valid)).text());

    expect(events).toEqual([{ type: 'done', finishReason: 'stop', model: 'served/model' }]);
  });

  test('logs the finish reason and usage details', async () => {
    const usage = { inputTokens: 10, outputTokens: 20, reasoningTokens: 5, cachedInputTokens: 3 };
    const truncated = await setup(async function* () {
      yield text('Hel');
      yield { type: 'finish', reason: 'length' };
      yield { type: 'usage', usage };
    });
    await (await truncated.post(valid)).text();

    expect(truncated.logs.length).toBe(1);
    expect(truncated.logs[0]!.finishReason).toBe('length');
    expect(truncated.logs[0]!.usage).toEqual(usage);

    const stopped = await setup(async function* () {
      yield text('Hel');
      yield { type: 'finish', reason: 'stop' };
    });
    await (await stopped.post(valid)).text();

    expect(stopped.logs.length).toBe(1);
    expect('finishReason' in stopped.logs[0]!).toBe(false);
  });

  test('a failure after usage still logs that usage', async () => {
    const usage = { inputTokens: 10, outputTokens: 20, reasoningTokens: 5, cachedInputTokens: 3 };
    const { post, logs } = await setup(async function* () {
      yield text('Hel');
      yield { type: 'usage', usage };
      throw new Error('boom');
    });

    const events = parseEvents(await (await post(valid)).text());

    expect(events.at(-1)).toEqual({ type: 'error', error: 'UPSTREAM_ERROR' });
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
    expect(logs[0]!.usage).toEqual(usage);
  });

  test('a reply cancelled after usage still logs that usage', async () => {
    const usage = { inputTokens: 10, outputTokens: 20 };
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let usageTaken!: () => void;
    const tookUsage = new Promise<void>((resolve) => (usageTaken = resolve));
    const { post, logs } = await setup(async function* () {
      yield text('Hel');
      yield { type: 'usage', usage };
      usageTaken();
      await released;
      yield text('late');
    });

    const res = await post(valid);
    const reader = res.body!.getReader();
    await reader.read();
    await reader.read();
    await tookUsage;

    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
    expect(logs[0]!.usage).toEqual(usage);
  });

  test('responds with a heartbeat before the provider sends anything', async () => {
    let release!: () => void;
    const released = new Promise<void>((r) => (release = r));
    const { post } = await setup(async function* () {
      await released;
      yield text('late');
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    const reader = res.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe(CHAT_STREAM_PING);
    release();
    let rest = '';
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      rest += new TextDecoder().decode(chunk.value);
    }
    expect(replyText(parseEvents(rest))).toBe('late');
  });

  test('sends a ping first and while the provider is silent', async () => {
    const { post, logs } = await setup(
      async function* () {
        await new Promise((r) => setTimeout(r, 60));
        yield text('done');
      },
      { chatHeartbeatMs: 10 },
    );
    const body = await (await post(valid)).text();
    expect(body).toStartWith(CHAT_STREAM_PING);
    expect(countPings(body)).toBeGreaterThanOrEqual(3);
    expect(replyText(parseEvents(body))).toBe('done');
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
    expect(replyText(parseEvents(await res.text()))).toBe('');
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
    expect(parseEvents(await res.text())).toEqual([{ type: 'error', error: 'UPSTREAM_ERROR' }]);
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(502);
    expect('empty' in logs[0]!).toBe(false);
  });

  test('a used-up provider quota sends a quota error with its reset time', async () => {
    const { post, logs } = await setup(async function* () {
      yield* [];
      throw new ChatQuotaExceededError(1795910400000);
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    expect(parseEvents(await res.text())).toEqual([
      { type: 'error', error: 'QUOTA_EXCEEDED', resetsAt: 1795910400000 },
    ]);
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(429);
  });

  test('a used-up provider quota without a reset time leaves it out', async () => {
    const { post } = await setup(async function* () {
      yield* [];
      throw new ChatQuotaExceededError(undefined);
    });
    const res = await post(valid);
    expect(parseEvents(await res.text())).toEqual([{ type: 'error', error: 'QUOTA_EXCEEDED' }]);
  });

  test('a failure after text sends an error event and closes normally', async () => {
    const { post, logs } = await setup(async function* () {
      yield text('Hel');
      throw new Error('PROVIDER_SECRET_DETAIL');
    });
    const res = await post(valid);
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(parseEvents(body)).toEqual([
      { type: 'delta', text: 'Hel' },
      { type: 'error', error: 'UPSTREAM_ERROR' },
    ]);
    expect(body).not.toContain('PROVIDER_SECRET_DETAIL');
    expect(logs.length).toBe(1);
    expect(logs[0]!.status).toBe(200);
    expect(JSON.stringify(logs)).not.toContain('PROVIDER_SECRET_DETAIL');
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
    expect(json).not.toContain('Hel');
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
            yield text('late');
          })();
        },
      },
      knowledge: 'k',
      allowedOrigins: ['https://site.dev'],
      limiter: createRateLimiter(),
      chatModelName: 'test-model',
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
      chatModelName: 'test-model',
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
      yield text('late');
    });

    const res = await post(valid);
    const reader = res.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe(CHAT_STREAM_PING);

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
      yield text('late');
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

  test('records one chat event when the done event is sent', async () => {
    const { post, chatEvents, recordings } = await setup();

    await (await post(valid)).text();
    await Promise.all(recordings);

    const stats = await chatEvents.summarize(new Date());

    expect(stats.questionsAnswered).toBe(1);
  });

  test('records an empty reply that reached done', async () => {
    const { post, chatEvents, recordings } = await setup(async function* () {
      yield { type: 'finish', reason: 'stop' };
    });

    const events = parseEvents(await (await post(valid)).text());
    await Promise.all(recordings);

    const stats = await chatEvents.summarize(new Date());

    expect(events).toEqual([{ type: 'done', finishReason: 'stop', model: 'test-model' }]);
    expect(stats.questionsAnswered).toBe(1);
  });

  test('does not record a reply the client cancelled', async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    const { post, chatEvents, recordings } = await setup(async function* () {
      await released;
      yield text('late');
    });

    const res = await post(valid);
    const reader = res.body!.getReader();
    await reader.read();

    await reader.cancel();
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));

    const stats = await chatEvents.summarize(new Date());

    expect(recordings.length).toBe(0);
    expect(stats.questionsAnswered).toBe(0);
  });

  test('does not record a reply that failed upstream', async () => {
    const { post, chatEvents, recordings } = await setup(async function* () {
      yield text('Hel');
      throw new Error('boom');
    });

    const events = parseEvents(await (await post(valid)).text());

    const stats = await chatEvents.summarize(new Date());

    expect(events.at(-1)).toEqual({ type: 'error', error: 'UPSTREAM_ERROR' });
    expect(recordings.length).toBe(0);
    expect(stats.questionsAnswered).toBe(0);
  });

  test('still streams the reply when recording fails', async () => {
    const { post, logs, recordings } = await setup(undefined, {
      wrapChatEvents: (repository) => ({
        record: () => Promise.reject(new Error('CHAT_EVENT_SECRET_DETAIL')),
        summarize: (now) => repository.summarize(now),
      }),
    });

    const events = parseEvents(await (await post(valid)).text());
    await Promise.allSettled(recordings);
    await new Promise((resolve) => setTimeout(resolve, 0));

    const failureEntries = logs.filter((entry) => entry.event === 'chat_event_failed');

    expect(replyText(events)).toBe('Hello');
    expect(events.at(-1)?.type).toBe('done');
    expect(recordings.length).toBe(1);
    expect(failureEntries.length).toBe(1);
    expect(failureEntries[0]?.status).toBe(200);
    expect(JSON.stringify(logs)).not.toContain('CHAT_EVENT_SECRET_DETAIL');
    expect('usage' in failureEntries[0]!).toBe(false);
    expect('finishReason' in failureEntries[0]!).toBe(false);
  });
});
