import { describe, expect, test } from 'bun:test';
import { ApiError } from './api-error';
import { createContentClient } from './content';

type Call = { url: string; init?: RequestInit };

const urlOf = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input));

const jsonFetch = (status: number, body: unknown) => {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: urlOf(input), init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
  return { fn, calls };
};

const failingFetch = (async () => {
  throw new Error('down');
}) as unknown as typeof fetch;

const caught = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return error;
  }
  return undefined;
};

describe('getProjects', () => {
  test('returns parsed JSON', async () => {
    const projects = [
      {
        id: 'a',
        title: 'T',
        description: 'D',
        tags: [],
        link: null,
        siteLink: null,
        year: '2024',
        sortOrder: 0,
      },
    ];
    const { fn, calls } = jsonFetch(200, projects);
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    expect(await client.getProjects()).toEqual(projects);
    expect(calls[0]!.url).toBe('http://test/api/projects');
  });

  test('maps a 502 body to UPSTREAM_ERROR', async () => {
    const { fn } = jsonFetch(502, { error: 'UPSTREAM_ERROR' });
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.getProjects());
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UPSTREAM_ERROR');
  });

  test('maps a network failure to UPSTREAM_ERROR', async () => {
    const client = createContentClient({ baseUrl: 'http://test', fetch: failingFetch });
    const err = await caught(client.getProjects());
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UPSTREAM_ERROR');
  });

  test('maps an unparseable error body to UPSTREAM_ERROR', async () => {
    const fn = (async () => new Response('<html>', { status: 500 })) as unknown as typeof fetch;
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.getProjects());
    expect((err as ApiError).code).toBe('UPSTREAM_ERROR');
  });
});

describe('getAbout', () => {
  test('returns parsed JSON', async () => {
    const about = { bio: ['x'], skills: ['y'] };
    const { fn } = jsonFetch(200, about);
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    expect(await client.getAbout()).toEqual(about);
  });

  test('maps a 404 to NOT_FOUND', async () => {
    const { fn } = jsonFetch(404, { error: 'NOT_FOUND' });
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    const err = await caught(client.getAbout());
    expect((err as ApiError).code).toBe('NOT_FOUND');
  });
});

describe('wakeApi', () => {
  test('GETs the health endpoint', async () => {
    const { fn, calls } = jsonFetch(200, { ok: true });
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    await client.wakeApi();
    expect(calls[0]!.url).toBe('http://test/api/health');
    expect(calls[0]!.init?.method ?? 'GET').toBe('GET');
  });

  test('resolves when fetch rejects', async () => {
    const client = createContentClient({ baseUrl: 'http://test', fetch: failingFetch });
    await expect(client.wakeApi()).resolves.toBeUndefined();
  });

  test('passes the signal to fetch', async () => {
    const { fn, calls } = jsonFetch(200, { ok: true });
    const client = createContentClient({ baseUrl: 'http://test', fetch: fn });
    const controller = new AbortController();
    await client.wakeApi(controller.signal);
    expect(calls[0]!.init?.signal).toBeDefined();
  });

  test('rejects when the signal aborts', async () => {
    const hanging = ((_: RequestInfo | URL, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        );
      })) as unknown as typeof fetch;
    const client = createContentClient({ baseUrl: 'http://test', fetch: hanging });
    const controller = new AbortController();
    const pending = client.wakeApi(controller.signal);
    controller.abort();
    await expect(pending).rejects.toBeDefined();
  });
});
