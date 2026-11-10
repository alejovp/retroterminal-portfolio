import { describe, expect, test } from 'bun:test';
import { AUTH_RATE_WINDOWS } from './admin';
import { passkeys } from '../db/schema';
import { ORIGIN, SETUP_TOKEN, sessionCookie, setupApp } from './test-setup';

const project = {
  title: 'P',
  description: 'd',
  tags: ['a'],
  link: null,
  year: '2024',
  sortOrder: 1,
};

async function insertPasskey(ctx: Awaited<ReturnType<typeof setupApp>>) {
  await ctx.db.insert(passkeys).values({
    id: 'cred-1',
    publicKey: new Uint8Array([1, 2, 3]),
    counter: 0,
    transports: [],
    label: 'dev',
  });
}

describe('admin session route', () => {
  test('reports unauthenticated and registration closed without a setup token', async () => {
    const { request } = await setupApp({ adminSetupToken: null });
    const res = await request('/api/admin/session');
    expect(await res.json()).toEqual({ authenticated: false, canRegister: false });
  });

  test('reports registration open when a token is configured', async () => {
    const { request } = await setupApp();
    const res = await request('/api/admin/session');
    expect(await res.json()).toEqual({ authenticated: false, canRegister: true });
  });

  test('reports authenticated with a valid cookie', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const res = await ctx.request('/api/admin/session', { headers: { Cookie: cookie } });
    expect((await res.json()) as object).toEqual({ authenticated: true, canRegister: true });
  });
});

describe('passkey registration', () => {
  const options = { token: SETUP_TOKEN, label: 'MacBook' };

  test('both register routes are 404 when no token is configured', async () => {
    const { request } = await setupApp({ adminSetupToken: null });
    const a = await request('/api/admin/passkeys/register/options', {
      method: 'POST',
      body: options,
    });
    const b = await request('/api/admin/passkeys/register/verify', {
      method: 'POST',
      body: { token: 'x', response: { id: 'a' } },
    });
    expect(a.status).toBe(404);
    expect(b.status).toBe(404);
    expect(await a.json()).toEqual({ error: 'NOT_FOUND' });
  });

  test('a wrong or different-length token is 403', async () => {
    const { request } = await setupApp();
    for (const token of ['wrong', SETUP_TOKEN.replace(/.$/, 'X')]) {
      const res = await request('/api/admin/passkeys/register/options', {
        method: 'POST',
        body: { token, label: 'a' },
      });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'FORBIDDEN' });
    }
  });

  test('invalid label is 400', async () => {
    const { request } = await setupApp();
    for (const label of ['', '   ', 'x'.repeat(41)]) {
      const res = await request('/api/admin/passkeys/register/options', {
        method: 'POST',
        body: { token: SETUP_TOKEN, label },
      });
      expect(res.status).toBe(400);
    }
  });

  test('options then verify returns 200 with a session cookie', async () => {
    const { request, cookieOf, app } = await setupApp();
    const first = await request('/api/admin/passkeys/register/options', {
      method: 'POST',
      body: options,
    });
    expect(first.status).toBe(200);
    const challenge = first.headers.getSetCookie().find((c) => c.startsWith('challenge_id='))!;
    expect(challenge).toContain('HttpOnly');
    expect(challenge).toContain('SameSite=Strict');
    expect(challenge).toContain('Path=/api/admin');
    const res = await request('/api/admin/passkeys/register/verify', {
      method: 'POST',
      body: { token: SETUP_TOKEN, response: { id: 'cred-1' } },
      headers: { Cookie: cookieOf(first, 'challenge_id')! },
    });
    expect(res.status).toBe(200);
    const line = res.headers.getSetCookie().find((c) => c.startsWith('session='))!;
    expect(line).toContain('HttpOnly');
    expect(line).toContain('SameSite=Lax');
    expect(line).toContain('Path=/');
    expect(line).toContain('Max-Age=604800');
    expect(line).not.toContain('Domain');
    expect(line).not.toContain('Secure');
    const check = await app.request('/api/admin/session', {
      headers: { Cookie: cookieOf(res, 'session')! },
    });
    expect(await check.json()).toEqual({ authenticated: true, canRegister: true });
  });

  test('verify without the challenge cookie is 400', async () => {
    const { request } = await setupApp();
    const res = await request('/api/admin/passkeys/register/verify', {
      method: 'POST',
      body: { token: SETUP_TOKEN, response: { id: 'cred-1' } },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
  });

  test('an https origin uses the __Host- cookie name with Secure', async () => {
    const { request, cookieOf } = await setupApp({ webauthnOrigin: 'https://a.dev/' });
    const first = await request('/api/admin/passkeys/register/options', {
      method: 'POST',
      body: options,
    });
    expect(first.headers.getSetCookie().find((c) => c.startsWith('challenge_id='))).toContain(
      'Secure',
    );
    const res = await request('/api/admin/passkeys/register/verify', {
      method: 'POST',
      body: { token: SETUP_TOKEN, response: { id: 'cred-1' } },
      headers: { Cookie: cookieOf(first, 'challenge_id')! },
    });
    expect(res.status).toBe(200);
    const line = res.headers.getSetCookie().find((c) => c.startsWith('__Host-session='))!;
    expect(line).toContain('Secure');
    expect(line).toContain('Path=/');
    expect(line).not.toContain('Domain');
  });
});

describe('passkey login', () => {
  test('options are 404 when no passkeys exist', async () => {
    const { request } = await setupApp();
    const res = await request('/api/admin/login/options', { method: 'POST' });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'NOT_FOUND' });
  });

  test('verify without the challenge cookie is 400', async () => {
    const { request } = await setupApp();
    const res = await request('/api/admin/login/verify', {
      method: 'POST',
      body: { response: { id: 'cred-1' } },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
  });

  test('options then verify starts a session, and the challenge is single-use', async () => {
    const ctx = await setupApp();
    await insertPasskey(ctx);
    const first = await ctx.request('/api/admin/login/options', { method: 'POST' });
    expect(first.status).toBe(200);
    const challenge = ctx.cookieOf(first, 'challenge_id')!;
    const verify = () =>
      ctx.request('/api/admin/login/verify', {
        method: 'POST',
        body: { response: { id: 'cred-1' } },
        headers: { Cookie: challenge },
      });
    const ok = await verify();
    expect(ok.status).toBe(200);
    expect(ctx.cookieOf(ok, 'session')).not.toBeNull();
    const again = await verify();
    expect(again.status).toBe(400);
  });

  test('a malformed response is 400', async () => {
    const ctx = await setupApp();
    await insertPasskey(ctx);
    const res = await ctx.request('/api/admin/login/verify', {
      method: 'POST',
      body: { response: 'nope' },
    });
    expect(res.status).toBe(400);
  });
});

describe('admin content routes', () => {
  test('every route without a cookie is 401', async () => {
    const { request } = await setupApp();
    const calls: [string, string, unknown?][] = [
      ['POST', '/api/admin/projects', project],
      ['PUT', '/api/admin/projects/00000000-0000-4000-8000-000000000000', project],
      ['DELETE', '/api/admin/projects/00000000-0000-4000-8000-000000000000'],
      ['PUT', '/api/admin/about', { bio: [], skills: [] }],
    ];
    for (const [method, path, body] of calls) {
      const res = await request(path, { method, ...(body ? { body } : {}) });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'UNAUTHORIZED' });
    }
  });

  test('an expired session is 401', async () => {
    let time = 1_000_000;
    const ctx = await setupApp({ now: () => time });
    const cookie = await sessionCookie(ctx);
    time += 8 * 86_400_000;
    const res = await ctx.request('/api/admin/projects', {
      method: 'POST',
      body: project,
      headers: { Cookie: cookie },
    });
    expect(res.status).toBe(401);
  });

  test('POST without Origin or with a foreign Origin is 403, an allowed Origin proceeds', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const send = (headers: Record<string, string>) =>
      ctx.app.request('/api/admin/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, ...headers },
        body: JSON.stringify(project),
      });
    const none = await send({});
    expect(none.status).toBe(403);
    expect(await none.json()).toEqual({ error: 'FORBIDDEN' });
    expect((await send({ Origin: 'https://evil.dev' })).status).toBe(403);
    expect((await send({ Origin: ORIGIN })).status).toBe(201);
  });

  test('project create, update, delete', async () => {
    const ctx = await setupApp();
    const headers = { Cookie: await sessionCookie(ctx) };
    const bad = await ctx.request('/api/admin/projects', {
      method: 'POST',
      body: { title: '' },
      headers,
    });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: 'INVALID_INPUT' });

    const created = await ctx.request('/api/admin/projects', {
      method: 'POST',
      body: project,
      headers,
    });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    expect(id).toBeTruthy();

    const updated = await ctx.request(`/api/admin/projects/${id}`, {
      method: 'PUT',
      body: { ...project, title: 'New' },
      headers,
    });
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as { title: string }).title).toBe('New');

    const unknown = await ctx.request('/api/admin/projects/00000000-0000-4000-8000-000000000000', {
      method: 'PUT',
      body: project,
      headers,
    });
    expect(unknown.status).toBe(404);
    const malformed = await ctx.request('/api/admin/projects/not-a-uuid', {
      method: 'PUT',
      body: project,
      headers,
    });
    expect(malformed.status).toBe(404);
    expect(await malformed.json()).toEqual({ error: 'NOT_FOUND' });

    expect((await ctx.request(`/api/admin/projects/${id}`, { method: 'DELETE', headers })).status).toBe(204);
    expect((await ctx.request(`/api/admin/projects/${id}`, { method: 'DELETE', headers })).status).toBe(404);
  });

  test('about upsert', async () => {
    const ctx = await setupApp();
    const headers = { Cookie: await sessionCookie(ctx) };
    const res = await ctx.request('/api/admin/about', {
      method: 'PUT',
      body: { bio: ['x'], skills: ['y'] },
      headers,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ bio: ['x'], skills: ['y'] });
  });

  test('a non-JSON content type is 400', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const res = await ctx.app.request('/api/admin/about', {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain', Origin: ORIGIN, Cookie: cookie },
      body: JSON.stringify({ bio: [], skills: [] }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'INVALID_INPUT' });
  });

  test('a body over 64 KB is rejected', async () => {
    const ctx = await setupApp();
    const res = await ctx.request('/api/admin/about', {
      method: 'PUT',
      body: { bio: ['x'.repeat(70_000)], skills: [] },
      headers: { Cookie: await sessionCookie(ctx) },
    });
    expect(res.status).toBe(413);
  });

  test('logout clears the session so the old cookie is 401', async () => {
    const ctx = await setupApp();
    const headers = { Cookie: await sessionCookie(ctx) };
    const out = await ctx.request('/api/admin/logout', { method: 'POST', headers });
    expect(out.status).toBe(204);
    const res = await ctx.request('/api/admin/projects', { method: 'POST', body: project, headers });
    expect(res.status).toBe(401);
  });
});

describe('auth rate limit and CORS', () => {
  test('the 11th login/options in 15 minutes from one IP is 429 with Retry-After', async () => {
    const { request } = await setupApp({ authWindows: [{ ms: 15 * 60_000, max: 10 }] });
    const headers = { 'X-Forwarded-For': '7.7.7.7' };
    for (let i = 0; i < 10; i++) {
      expect((await request('/api/admin/login/options', { method: 'POST', headers })).status).toBe(404);
    }
    const res = await request('/api/admin/login/options', { method: 'POST', headers });
    expect(res.status).toBe(429);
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
  test('logs hold no session token, setup token or challenge id', async () => {
    const ctx = await setupApp();
    const cookie = await sessionCookie(ctx);
    const first = await ctx.request('/api/admin/passkeys/register/options', {
      method: 'POST',
      body: { token: SETUP_TOKEN, label: 'a' },
    });
    const challenge = ctx.cookieOf(first, 'challenge_id')!;
    await ctx.request('/api/admin/passkeys/register/verify', {
      method: 'POST',
      body: { token: SETUP_TOKEN, response: { id: 'cred-1' } },
      headers: { Cookie: challenge },
    });
    await ctx.request('/api/admin/projects', { method: 'POST', body: project, headers: { Cookie: cookie } });
    expect(ctx.logs.length).toBeGreaterThan(0);
    const json = JSON.stringify(ctx.logs);
    expect(json).not.toContain(cookie.split('=')[1]!);
    expect(json).not.toContain(SETUP_TOKEN);
    expect(json).not.toContain(challenge.split('=')[1]!);
  });
});

describe('origin, limiter scope, CORS and logout cookie', () => {
  test('auth routes require an allowed Origin', async () => {
    const { app } = await setupApp();
    const paths = [
      '/api/admin/passkeys/register/options',
      '/api/admin/login/options',
      '/api/admin/login/verify',
      '/api/admin/logout',
    ];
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

  test('the limiter covers login/verify but not session or public routes', async () => {
    const { request } = await setupApp({ authWindows: AUTH_RATE_WINDOWS });
    const headers = { 'X-Forwarded-For': '8.8.8.8' };
    const verify = [];
    for (let i = 0; i < 11; i++) {
      verify.push(
        (
          await request('/api/admin/login/verify', {
            method: 'POST',
            body: { response: { id: 'a' } },
            headers,
          })
        ).status,
      );
    }
    expect(verify.slice(0, 10)).not.toContain(429);
    expect(verify[10]).toBe(429);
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
