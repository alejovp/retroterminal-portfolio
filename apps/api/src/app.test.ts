import { describe, expect, test } from 'bun:test';
import { createApp } from './app';
import { createRateLimiter } from './shared/rate-limit/rate-limiter';
import type { ChatProvider } from './modules/chat/chat-provider';
import { createSessionRepository } from './modules/auth/session.repository';
import { createContentRepository } from './modules/content/content.repository';
import { createTestDb } from './db/test-db';
import { createChatEventsRepository } from './modules/stats/chat-events.repository';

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

async function setup() {
  const provider: ChatProvider = {
    async *stream() {
      yield { type: 'text', text: 'Hello' };
    },
  };
  const app = createApp({
    provider,
    ...(await contentDeps()),
    knowledge: 'k',
    chatModelName: 'test-model',
    allowedOrigins: ['https://site.dev'],
    limiter: createRateLimiter(),
  });
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://site.dev', ...headers },
      body: JSON.stringify(body),
    });
  return { app, post };
}

const valid = { messages: [{ role: 'user', content: 'SECRET_QUESTION' }] };

describe('app', () => {
  test('health', async () => {
    const { app } = await setup();
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  test('preflight', async () => {
    const { app } = await setup();
    const res = await app.request('/api/chat', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://site.dev',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://site.dev');
  });

  test('disallowed origin', async () => {
    const { post } = await setup();
    const res = await post(valid, { Origin: 'https://evil.dev' });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});
