import { describe, expect, test } from 'bun:test';
import { ApiError } from './api-error';
import { createAdminClient } from './admin';

type Call = { url: string; method: string; credentials: string; body: string };

const project = {
  id: 'p1',
  title: 'T',
  description: 'D',
  tags: [],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder: 0,
};
const input = {
  title: 'T',
  description: 'D',
  tags: [],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder: 0,
};

const routedFetch = (routes: Record<string, { status: number; body?: unknown }>) => {
  const calls: Call[] = [];
  const fn = (async (arg: RequestInfo | URL, init?: RequestInit) => {
    const req = arg instanceof Request ? arg : new Request(String(arg), init);
    const path = new URL(req.url).pathname;
    calls.push({
      url: path,
      method: req.method,
      credentials: init?.credentials ?? req.credentials,
      body: await req.clone().text(),
    });
    const route = routes[`${req.method} ${path}`] ?? { status: 404, body: { error: 'NOT_FOUND' } };
    if (route.status === 204) {
      return new Response(null, { status: 204 });
    }
    return new Response(JSON.stringify(route.body), {
      status: route.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  return { fn, calls };
};

const caught = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return error;
  }
  return undefined;
};

describe('credentials', () => {
  test('every admin call includes credentials', async () => {
    const { fn, calls } = routedFetch({
      'GET /api/admin/session': { status: 200, body: { authenticated: true } },
      'POST /api/admin/logout': { status: 204 },
      'POST /api/admin/projects': { status: 201, body: project },
      'PUT /api/admin/projects/p1': { status: 200, body: project },
      'DELETE /api/admin/projects/p1': { status: 204 },
      'PUT /api/admin/about': { status: 200, body: { bio: [], skills: [] } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    await client.getSession();
    await client.createProject(input);
    await client.updateProject('p1', input);
    await client.deleteProject('p1');
    await client.saveAbout({ bio: [], skills: [] });
    await client.logout();
    expect(calls).toHaveLength(6);
    for (const call of calls) {
      expect(call.credentials).toBe('include');
    }
  });
});

describe('loginWithPassword', () => {
  test('posts the password as JSON with credentials included', async () => {
    const { fn, calls } = routedFetch({
      'POST /api/admin/login': { status: 200, body: { ok: true } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    await client.loginWithPassword('correct horse battery');
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('/api/admin/login');
    expect(calls[0]!.method).toBe('POST');
    expect(calls[0]!.credentials).toBe('include');
    expect(JSON.parse(calls[0]!.body)).toEqual({ password: 'correct horse battery' });
  });

  test('401 maps to UNAUTHORIZED', async () => {
    const { fn } = routedFetch({
      'POST /api/admin/login': { status: 401, body: { error: 'UNAUTHORIZED' } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.loginWithPassword('wrong password'));
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
  });

  test('404 maps to NOT_FOUND', async () => {
    const { fn } = routedFetch({});
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.loginWithPassword('any password'));
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('NOT_FOUND');
  });

  test('429 maps to RATE_LIMITED', async () => {
    const { fn } = routedFetch({
      'POST /api/admin/login': { status: 429, body: { error: 'RATE_LIMITED' } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.loginWithPassword('any password'));
    expect((err as ApiError).code).toBe('RATE_LIMITED');
  });
});

describe('errors', () => {
  test('401 on updateProject becomes UNAUTHORIZED', async () => {
    const { fn } = routedFetch({
      'PUT /api/admin/projects/p1': { status: 401, body: { error: 'UNAUTHORIZED' } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.updateProject('p1', input));
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
  });
});
