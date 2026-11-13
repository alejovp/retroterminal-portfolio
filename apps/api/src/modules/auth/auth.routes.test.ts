import { describe, expect, test } from 'bun:test';
import { ORIGIN, PASSWORD, PASSWORD_HASH, sessionCookie, setupApp } from '../../test/setup-app';
import { AUTH_RATE_WINDOWS } from './auth-rate-limit';

const project = {
  title: 'P',
  description: 'd',
  tags: ['a'],
  link: null,
  year: '2024',
  sortOrder: 1,
};

const login = (ctx: Awaited<ReturnType<typeof setupApp>>, password: unknown, headers = {}) =>
  ctx.request('/api/admin/login', { method: 'POST', body: { password }, headers });

describe('admin session route', () => {
  test('reports unauthenticated without a cookie', async () => {
    const { request } = await setupApp();
    const res = await request('/api/admin/session');
    expect(await res.json()).toEqual({ authenticated: false });
  });

  test('reports authenticated with a valid cookie', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const res = await ctx.request('/api/admin/session', { headers: { Cookie: cookie } });
    expect((await res.json()) as object).toEqual({ authenticated: true });
  });
});

describe('password login', () => {
  test('the correct password returns 200 with a session cookie that authenticates', async () => {
    const ctx = await setupApp();
    const res = await login(ctx, PASSWORD);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const line = res.headers.getSetCookie().find((c) => c.startsWith('session='))!;
    expect(line).toContain('HttpOnly');
    expect(line).toContain('SameSite=Lax');
    expect(line).toContain('Path=/');
    expect(line).toContain('Max-Age=604800');
    expect(line).not.toContain('Domain');
    expect(line).not.toContain('Secure');
    const check = await ctx.app.request('/api/admin/session', {
      headers: { Cookie: ctx.cookieOf(res, 'session')! },
    });
    expect(await check.json()).toEqual({ authenticated: true });
  });

  test('a wrong password is 401 with no cookie', async () => {
    const ctx = await setupApp();
    for (const password of ['wrong password', `${PASSWORD} `, PASSWORD.toUpperCase()]) {
      const res = await login(ctx, password);
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'UNAUTHORIZED' });
      expect(res.headers.getSetCookie()).toEqual([]);
    }
  });

  test('login is 404 when no password hash is configured', async () => {
    const ctx = await setupApp({ adminPasswordHash: null });
    const res = await login(ctx, PASSWORD);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NOT_FOUND' });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  test('a disabled login answers 404 even with an invalid body', async () => {
    const ctx = await setupApp({ adminPasswordHash: null });
    const res = await login(ctx, '');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NOT_FOUND' });
  });

  test('an empty, too long or missing password is 400', async () => {
    const ctx = await setupApp();
    for (const password of ['', 'x'.repeat(257), 42, undefined]) {
      const res = await login(ctx, password);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
    }
  });

  test('a 256-character password is accepted as input', async () => {
    const ctx = await setupApp();
    expect((await login(ctx, 'x'.repeat(256))).status).toBe(401);
  });

  test('login without Origin or with a foreign Origin is 403', async () => {
    const { app } = await setupApp();
    const send = (headers: Record<string, string>) =>
      app.request('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ password: PASSWORD }),
      });
    const none = await send({});
    expect(none.status).toBe(403);
    expect(await none.json()).toEqual({ error: 'FORBIDDEN' });
    expect(none.headers.getSetCookie()).toEqual([]);
    expect((await send({ Origin: 'https://evil.dev' })).status).toBe(403);
  });

  test('an https site origin uses the __Host- cookie name with Secure', async () => {
    const ctx = await setupApp({ siteOrigin: 'https://a.dev/' });
    const res = await login(ctx, PASSWORD);
    expect(res.status).toBe(200);
    const line = res.headers.getSetCookie().find((c) => c.startsWith('__Host-session='))!;
    expect(line).toContain('Secure');
    expect(line).toContain('Path=/');
    expect(line).not.toContain('Domain');
  });

  test('the old two-step login routes are gone', async () => {
    const { request } = await setupApp();
    for (const path of ['/api/admin/login/options', '/api/admin/login/verify']) {
      expect((await request(path, { method: 'POST', body: {} })).status).toBe(404);
    }
  });
});

describe('auth rate limit and CORS', () => {
  test('the 11th login in 15 minutes from one IP is 429 with Retry-After', async () => {
    const ctx = await setupApp({ authWindows: [{ ms: 15 * 60_000, max: 10 }] });
    const headers = { 'X-Forwarded-For': '7.7.7.7' };
    for (let i = 0; i < 10; i++) {
      expect((await login(ctx, 'wrong password', headers)).status).toBe(401);
    }
    const res = await login(ctx, PASSWORD, headers);
    expect(res.status).toBe(429);
    expect(res.headers.getSetCookie()).toEqual([]);
    expect(res.headers.get('retry-after')).not.toBeNull();
    expect(await res.json()).toEqual({ error: 'RATE_LIMITED' });
  });

  test('preflight for PUT allows credentials', async () => {
    const { app } = await setupApp();
    const res = await app.request('/api/admin/about', {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGIN,
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(res.headers.get('access-control-allow-methods')).toContain('PUT');
  });
});

describe('logging', () => {
  test('logs hold no password, hash or session token', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const ok = await login(ctx, PASSWORD);
    await login(ctx, 'wrong password');
    await ctx.request('/api/admin/projects', {
      method: 'POST',
      body: project,
      headers: { Cookie: cookie },
    });
    expect(ctx.logs.length).toBeGreaterThan(0);
    const json = JSON.stringify(ctx.logs);
    expect(json).not.toContain(cookie.split('=')[1]!);
    expect(json).not.toContain(ctx.cookieOf(ok, 'session')!.split('=')[1]!);
    expect(json).not.toContain(PASSWORD);
    expect(json).not.toContain('wrong password');
    expect(json).not.toContain(PASSWORD_HASH);
  });
});

describe('origin, limiter scope, CORS and logout cookie', () => {
  test('auth routes require an allowed Origin', async () => {
    const { app } = await setupApp();
    const paths = ['/api/admin/login', '/api/admin/logout'];
    for (const path of paths) {
      const send = (headers: Record<string, string>) =>
        app.request(path, { method: 'POST', headers });
      const none = await send({});
      expect(none.status).toBe(403);
      expect(await none.json()).toEqual({ error: 'FORBIDDEN' });
      expect((await send({ Origin: 'https://evil.dev' })).status).toBe(403);
    }
  });

  test('the production auth window is 10 requests per 15 minutes', () => {
    expect(AUTH_RATE_WINDOWS).toEqual([{ ms: 15 * 60_000, max: 10 }]);
  });

  test('the limiter covers login but not session or public routes', async () => {
    const ctx = await setupApp({ authWindows: AUTH_RATE_WINDOWS });
    const { request } = ctx;
    const headers = { 'X-Forwarded-For': '8.8.8.8' };
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await login(ctx, 'wrong password', headers)).status);
    }
    expect(statuses.slice(0, 10)).not.toContain(429);
    expect(statuses[10]).toBe(429);
    for (const path of ['/api/admin/session', '/api/projects']) {
      for (let i = 0; i < 12; i++) {
        expect((await request(path, { headers })).status).not.toBe(429);
      }
    }
  });

  test('a foreign origin gets no CORS allow-origin header', async () => {
    const { app } = await setupApp();
    const get = await app.request('/api/projects', { headers: { Origin: 'https://evil.dev' } });
    expect(get.headers.get('access-control-allow-origin')).toBeNull();
    const pre = await app.request('/api/admin/about', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil.dev',
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    expect(pre.headers.get('access-control-allow-origin')).toBeNull();
  });

  test('logout expires the session cookie', async () => {
    const ctx = await setupApp();
    const res = await ctx.request('/api/admin/logout', {
      method: 'POST',
      headers: { Cookie: await sessionCookie(ctx) },
    });
    expect(res.status).toBe(204);
    const line = res.headers.getSetCookie().find((c) => c.startsWith('session='))!;
    expect(line).toContain('Max-Age=0');
  });
});

describe('admin guards', () => {
  test('admin logs carry the handler path', async () => {
    const ctx = await setupApp();
    await login(ctx, PASSWORD);
    const routes = ctx.logs.map((entry) => entry.route);
    expect(routes).toContain('/api/admin/login');
    expect(routes).not.toContain('/api/admin/*');
  });

  test('a disabled login counts toward the rate limit and is 404', async () => {
    const ctx = await setupApp({ adminPasswordHash: null, authWindows: [{ ms: 60_000, max: 1 }] });
    expect((await login(ctx, PASSWORD)).status).toBe(404);
    expect((await login(ctx, PASSWORD)).status).toBe(429);
  });
});
