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
  year: '2024',
  sortOrder: 0,
};
const input = {
  title: 'T',
  description: 'D',
  tags: [],
  link: null,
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
    if (route.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(route.body), {
      status: route.status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  return { fn, calls };
};

const notAllowed = () => {
  const error = new Error('cancelled');
  error.name = 'NotAllowedError';
  return error;
};

const caught = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return error;
  }
  return undefined;
};

const unused = async () => {
  throw new Error('unused');
};
const unusedWebauthn = { startRegistration: unused, startAuthentication: unused } as never;

describe('credentials', () => {
  test('every admin call includes credentials', async () => {
    const { fn, calls } = routedFetch({
      'GET /api/admin/session': { status: 200, body: { authenticated: true, canRegister: false } },
      'POST /api/admin/logout': { status: 204 },
      'POST /api/admin/projects': { status: 201, body: project },
      'PUT /api/admin/projects/p1': { status: 200, body: project },
      'DELETE /api/admin/projects/p1': { status: 204 },
      'PUT /api/admin/about': { status: 200, body: { bio: [], skills: [] } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn, webauthn: unusedWebauthn });
    await client.getSession();
    await client.createProject(input);
    await client.updateProject('p1', input);
    await client.deleteProject('p1');
    await client.saveAbout({ bio: [], skills: [] });
    await client.logout();
    expect(calls).toHaveLength(6);
    for (const call of calls) expect(call.credentials).toBe('include');
  });
});

describe('loginWithPasskey', () => {
  test('posts options, authenticates, posts the result to verify', async () => {
    const { fn, calls } = routedFetch({
      'POST /api/admin/login/options': { status: 200, body: { challenge: 'c' } },
      'POST /api/admin/login/verify': { status: 200, body: { ok: true } },
    });
    const seen: unknown[] = [];
    const client = createAdminClient({
      baseUrl: 'http://test',
      fetch: fn,
      webauthn: {
        startRegistration: unused,
        startAuthentication: async (arg: unknown) => {
          seen.push(arg);
          return { id: 'cred' };
        },
      } as never,
    });
    await client.loginWithPasskey();
    expect(seen).toEqual([{ optionsJSON: { challenge: 'c' } }]);
    expect(calls.map((c) => c.url)).toEqual(['/api/admin/login/options', '/api/admin/login/verify']);
    expect(JSON.parse(calls[1]!.body)).toEqual({ response: { id: 'cred' } });
  });

  test('NotAllowedError becomes AUTH_CANCELLED', async () => {
    const { fn } = routedFetch({
      'POST /api/admin/login/options': { status: 200, body: { challenge: 'c' } },
    });
    const client = createAdminClient({
      baseUrl: 'http://test',
      fetch: fn,
      webauthn: {
        startRegistration: unused,
        startAuthentication: async () => {
          throw notAllowed();
        },
      } as never,
    });
    const err = await caught(client.loginWithPasskey());
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('AUTH_CANCELLED');
  });

  test('404 on options maps to NOT_FOUND', async () => {
    const { fn } = routedFetch({});
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn, webauthn: unusedWebauthn });
    const err = await caught(client.loginWithPasskey());
    expect((err as ApiError).code).toBe('NOT_FOUND');
  });
});

describe('registerPasskey', () => {
  test('sends token and label, then token and response', async () => {
    const { fn, calls } = routedFetch({
      'POST /api/admin/passkeys/register/options': { status: 200, body: { challenge: 'r' } },
      'POST /api/admin/passkeys/register/verify': { status: 200, body: { ok: true } },
    });
    const client = createAdminClient({
      baseUrl: 'http://test',
      fetch: fn,
      webauthn: { startRegistration: async () => ({ id: 'new' }), startAuthentication: unused } as never,
    });
    await client.registerPasskey('tok', 'laptop');
    expect(JSON.parse(calls[0]!.body)).toEqual({ token: 'tok', label: 'laptop' });
    expect(JSON.parse(calls[1]!.body)).toEqual({ token: 'tok', response: { id: 'new' } });
  });

  test('NotAllowedError becomes AUTH_CANCELLED', async () => {
    const { fn } = routedFetch({
      'POST /api/admin/passkeys/register/options': { status: 200, body: { challenge: 'r' } },
    });
    const client = createAdminClient({
      baseUrl: 'http://test',
      fetch: fn,
      webauthn: {
        startRegistration: async () => {
          throw notAllowed();
        },
        startAuthentication: unused,
      } as never,
    });
    const err = await caught(client.registerPasskey('tok', 'laptop'));
    expect((err as ApiError).code).toBe('AUTH_CANCELLED');
  });
});

describe('errors', () => {
  test('401 on updateProject becomes UNAUTHORIZED', async () => {
    const { fn } = routedFetch({
      'PUT /api/admin/projects/p1': { status: 401, body: { error: 'UNAUTHORIZED' } },
    });
    const client = createAdminClient({ baseUrl: 'http://test', fetch: fn, webauthn: unusedWebauthn });
    const err = await caught(client.updateProject('p1', input));
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
  });
});
