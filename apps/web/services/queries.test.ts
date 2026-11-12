import { describe, expect, test } from 'bun:test';
import { ApiError } from './api-error';
import { createHealthQuery, createQueries, queryKeys } from './queries';
import { createQueryClient, RequestTimeoutError } from './query-client';

const about = { bio: ['Hello'], skills: ['TS'] };

function context() {
  return { signal: new AbortController().signal } as Parameters<
    NonNullable<ReturnType<typeof createQueries>['aboutQuery']['queryFn']>
  >[0];
}

describe('queryKeys', () => {
  test('defines every key once', () => {
    expect(queryKeys).toEqual({
      projects: ['projects'],
      about: ['about'],
      session: ['admin', 'session'],
      health: ['health'],
    });
  });

  test('query options use the registered keys', () => {
    const queries = createQueries({
      getProjects: async () => [],
      getAbout: async () => about,
      getSession: async () => ({ authenticated: false }),
    });
    expect([...queries.projectsQuery.queryKey]).toEqual(['projects']);
    expect([...queries.aboutQuery.queryKey]).toEqual(['about']);
    expect([...queries.sessionQuery.queryKey]).toEqual(['admin', 'session']);
  });

  test('the session is re-checked whenever it is used', () => {
    const queries = createQueries({
      getProjects: async () => [],
      getAbout: async () => about,
      getSession: async () => ({ authenticated: false }),
    });
    expect(queries.sessionQuery.staleTime).toBe(0);
  });
});

describe('aboutQuery', () => {
  test('maps NOT_FOUND to null', async () => {
    const { aboutQuery } = createQueries({
      getProjects: async () => [],
      getAbout: async () => {
        throw new ApiError('NOT_FOUND');
      },
      getSession: async () => ({ authenticated: false }),
    });
    expect(await aboutQuery.queryFn!(context())).toBeNull();
  });

  test('passes other errors through', async () => {
    const { aboutQuery } = createQueries({
      getProjects: async () => [],
      getAbout: async () => {
        throw new ApiError('UPSTREAM_ERROR');
      },
      getSession: async () => ({ authenticated: false }),
    });
    await expect(aboutQuery.queryFn!(context())).rejects.toMatchObject({ code: 'UPSTREAM_ERROR' });
  });

  test('returns the about data', async () => {
    const { aboutQuery } = createQueries({
      getProjects: async () => [],
      getAbout: async () => about,
      getSession: async () => ({ authenticated: false }),
    });
    expect(await aboutQuery.queryFn!(context())).toEqual(about);
  });
});

describe('timeouts', () => {
  test('a timed-out request fails without retries', async () => {
    let attempts = 0;
    const hang = (signal?: AbortSignal) =>
      new Promise<never>((_, reject) => {
        attempts += 1;
        signal?.addEventListener('abort', () => reject(new ApiError('UPSTREAM_ERROR')));
      });
    const { projectsQuery } = createQueries(
      { getProjects: hang, getAbout: hang, getSession: hang },
      20,
    );
    const qc = createQueryClient();
    qc.setDefaultOptions({ queries: { ...qc.getDefaultOptions().queries, retryDelay: 1 } });
    await expect(qc.fetchQuery(projectsQuery)).rejects.toBeInstanceOf(ApiError);
    expect(attempts).toBe(1);
  });

  test('an upstream error that is not a timeout is still retried', async () => {
    let attempts = 0;
    const fail = async () => {
      attempts += 1;
      throw new ApiError('UPSTREAM_ERROR');
    };
    const { projectsQuery } = createQueries({
      getProjects: fail,
      getAbout: fail,
      getSession: fail,
    });
    const qc = createQueryClient();
    qc.setDefaultOptions({ queries: { ...qc.getDefaultOptions().queries, retryDelay: 1 } });
    await expect(qc.fetchQuery(projectsQuery)).rejects.toBeInstanceOf(ApiError);
    expect(attempts).toBe(3);
  });
});

describe('request signals', () => {
  test('query functions pass a signal that times out', async () => {
    let received: AbortSignal | undefined;
    const { projectsQuery } = createQueries(
      {
        getProjects: async (signal) => {
          received = signal;
          return [];
        },
        getAbout: async () => about,
        getSession: async () => ({ authenticated: false }),
      },
      20,
    );
    await projectsQuery.queryFn!(context() as never);
    expect(received).toBeDefined();
    await Bun.sleep(40);
    expect(received!.aborted).toBe(true);
  });
});

describe('healthQuery', () => {
  test('resolves once the API answers', async () => {
    const query = createHealthQuery(async () => undefined, 20);
    expect(await createQueryClient().fetchQuery(query)).toBe(true);
  });

  test('fails with a timeout when the API never answers', async () => {
    let attempts = 0;
    const hang = (signal: AbortSignal) =>
      new Promise<void>((_, reject) => {
        attempts += 1;
        signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const query = createHealthQuery(hang, 20);
    await expect(createQueryClient().fetchQuery(query)).rejects.toBeInstanceOf(RequestTimeoutError);
    expect(attempts).toBe(1);
  });
});
