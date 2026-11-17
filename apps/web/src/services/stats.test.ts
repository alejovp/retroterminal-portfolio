import { describe, expect, test } from 'bun:test';
import { ApiError } from './api-error';
import { createStatsClient } from './stats';

const urlOf = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input));

const jsonFetch = (status: number, body: unknown) => {
  const urls: string[] = [];
  const fn = (async (input: RequestInfo | URL) => {
    urls.push(urlOf(input));

    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;

  return { fn, urls };
};

const caught = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  return undefined;
};

const days = Array.from({ length: 14 }, (_, index) => ({
  day: `2026-11-${String(index + 1).padStart(2, '0')}`,
  questions: index,
  averageThinkingMs: null,
  outputTokens: 0,
}));

const stats = {
  chat: {
    questionsAnswered: 91,
    averageThinkingMs: 41234,
    tokensServed: 12000,
    lastQuestionAt: '2026-11-16T11:00:00.000Z',
    days,
  },
  code: { commits: 120, lastCommitAt: '2026-11-15T10:00:00.000Z', ciStatus: 'passing' },
};

describe('getStats', () => {
  test('returns the validated statistics', async () => {
    const { fn, urls } = jsonFetch(200, stats);
    const client = createStatsClient({ baseUrl: 'http://test', fetch: fn });

    expect(await client.getStats()).toEqual(stats as never);
    expect(urls[0]).toBe('http://test/api/stats');
  });

  test('accepts a missing code section', async () => {
    const { fn } = jsonFetch(200, { ...stats, code: null });
    const client = createStatsClient({ baseUrl: 'http://test', fetch: fn });

    expect((await client.getStats()).code).toBeNull();
  });

  test('rejects a body that fails the schema with UPSTREAM_ERROR', async () => {
    const { fn } = jsonFetch(200, { chat: { questionsAnswered: 'many' }, code: null });
    const client = createStatsClient({ baseUrl: 'http://test', fetch: fn });
    const error = await caught(client.getStats());

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('UPSTREAM_ERROR');
  });

  test('maps a failed response to UPSTREAM_ERROR', async () => {
    const { fn } = jsonFetch(502, { error: 'UPSTREAM_ERROR' });
    const client = createStatsClient({ baseUrl: 'http://test', fetch: fn });
    const error = await caught(client.getStats());

    expect((error as ApiError).code).toBe('UPSTREAM_ERROR');
  });
});
