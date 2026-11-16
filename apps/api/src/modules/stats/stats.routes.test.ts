import { describe, expect, test } from 'bun:test';
import { statsResponseSchema } from '@portfolio/shared/stats';
import type { GithubProvider } from './github-provider';
import { setupApp } from '../../test/setup-app';

describe('stats routes', () => {
  test('GET /api/stats answers the shared schema with Cache-Control public, max-age=60', async () => {
    const { request } = await setupApp();

    const res = await request('/api/stats');

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60');
    expect(statsResponseSchema.safeParse(await res.json()).success).toBe(true);
  });

  test('answers 200 with code: null when GitHub throws', async () => {
    const github: GithubProvider = {
      fetchCodeStats: async () => {
        throw new Error('token ghp_secret leaked');
      },
    };
    const { request, logs } = await setupApp({ github });

    const res = await request('/api/stats');
    const body = statsResponseSchema.parse(await res.json());

    expect(res.status).toBe(200);
    expect(body.code).toBeNull();
    expect(logs.some((entry) => entry.event === 'github_failed')).toBe(true);
    expect(JSON.stringify(logs)).not.toContain('ghp_secret');
  });
});
