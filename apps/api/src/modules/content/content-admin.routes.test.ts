import { describe, expect, test } from 'bun:test';
import { ORIGIN, sessionCookie, setupApp } from '../../test/setup-app';

const project = {
  title: 'P',
  description: 'd',
  tags: ['a'],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder: 1,
};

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

    expect(
      (await ctx.request(`/api/admin/projects/${id}`, { method: 'DELETE', headers })).status,
    ).toBe(204);
    expect(
      (await ctx.request(`/api/admin/projects/${id}`, { method: 'DELETE', headers })).status,
    ).toBe(404);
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
    const res = await ctx.request('/api/admin/projects', {
      method: 'POST',
      body: project,
      headers,
    });
    expect(res.status).toBe(401);
  });
});
