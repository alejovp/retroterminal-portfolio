import { describe, expect, test } from 'bun:test';
import {
  ciStatusFromConclusions,
  commitCountFromLinkHeader,
  createGithubProvider,
} from './github-provider';

const repository = 'alejovp/retroterminal-portfolio';

type RecordedRequest = { url: string; headers: Record<string, string> };

function createStubFetch(
  respond: (url: string) => Response,
  recorded: RecordedRequest[] = [],
): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    recorded.push({ url, headers: { ...(init?.headers as Record<string, string>) } });

    return respond(url);
  }) as typeof fetch;
}

function jsonResponse(body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function healthyResponder(options: { commits?: unknown; conclusions?: (string | null)[] } = {}) {
  return (url: string): Response => {
    if (url.includes('/actions/')) {
      const conclusions = options.conclusions ?? ['success'];

      return jsonResponse({
        workflow_runs: conclusions.map((conclusion) => ({ conclusion })),
      });
    }

    return jsonResponse(
      options.commits ?? [{ commit: { committer: { date: '2026-11-10T12:00:00Z' } } }],
      {
        link: '<https://api.github.com/repositories/1/commits?sha=main&per_page=1&page=312>; rel="last"',
      },
    );
  };
}

describe('commitCountFromLinkHeader', () => {
  test('reads the commit count from the last page link', () => {
    const link =
      '<https://api.github.com/repositories/1/commits?sha=main&per_page=1&page=2>; rel="next", <https://api.github.com/repositories/1/commits?sha=main&per_page=1&page=312>; rel="last"';

    expect(commitCountFromLinkHeader(link, 1)).toBe(312);
  });

  test('no link header means one page', () => {
    expect(commitCountFromLinkHeader(null, 1)).toBe(1);
    expect(commitCountFromLinkHeader(null, 0)).toBe(0);
  });
});

describe('ciStatusFromConclusions', () => {
  test('takes the CI status from the newest run with a verdict', () => {
    expect(ciStatusFromConclusions(['cancelled', 'skipped', 'success', 'failure'])).toBe('passing');
    expect(ciStatusFromConclusions(['cancelled', 'timed_out'])).toBe('failing');
    expect(ciStatusFromConclusions(['failure'])).toBe('failing');
    expect(ciStatusFromConclusions(['cancelled', 'neutral', null])).toBe('unknown');
    expect(ciStatusFromConclusions([])).toBe('unknown');
  });
});

describe('createGithubProvider', () => {
  test('requests commits on main and the last 10 completed ci.yml runs', async () => {
    const recorded: RecordedRequest[] = [];
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(healthyResponder(), recorded),
    });

    await provider.fetchCodeStats();

    const urls = recorded.map((request) => request.url).sort();

    expect(urls).toEqual([
      `https://api.github.com/repos/${repository}/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=10`,
      `https://api.github.com/repos/${repository}/commits?sha=main&per_page=1`,
    ]);

    for (const request of recorded) {
      expect(request.headers.Accept).toBe('application/vnd.github+json');
      expect(request.headers['X-GitHub-Api-Version']).toBe('2022-11-28');
      expect(request.headers['User-Agent']).toBe('retroterminal-portfolio-api');
      expect(request.headers.Authorization).toBeUndefined();
    }
  });

  test('sends the token only when one is configured', async () => {
    const recorded: RecordedRequest[] = [];
    const provider = createGithubProvider({
      repository,
      token: 'secret-token',
      fetch: createStubFetch(healthyResponder(), recorded),
    });

    await provider.fetchCodeStats();

    expect(recorded).toHaveLength(2);

    for (const request of recorded) {
      expect(request.headers.Authorization).toBe('Bearer secret-token');
    }
  });

  test('returns the commit count, last commit date and CI status', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(healthyResponder({ conclusions: ['cancelled', 'failure'] })),
    });

    expect(await provider.fetchCodeStats()).toEqual({
      commits: 312,
      lastCommitAt: '2026-11-10T12:00:00.000Z',
      ciStatus: 'failing',
    });
  });

  test('returns null as lastCommitAt when the repository has no commits', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch((url) =>
        url.includes('/actions/') ? jsonResponse({ workflow_runs: [] }) : jsonResponse([]),
      ),
    });

    expect(await provider.fetchCodeStats()).toEqual({
      commits: 0,
      lastCommitAt: null,
      ciStatus: 'unknown',
    });
  });

  test('throws a request error carrying the status when GitHub answers 403', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(
        () => new Response(JSON.stringify({ message: 'rate limit' }), { status: 403 }),
      ),
    });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({
      name: 'GithubRequestError',
      reason: 403,
    });
  });

  test('throws a request error carrying the status when GitHub answers 404', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(() => new Response('{}', { status: 404 })),
    });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({ reason: 404 });
  });

  test('reports a timeout when the request is aborted', async () => {
    const abortingFetch = (async () => {
      throw new DOMException('timed out', 'TimeoutError');
    }) as unknown as typeof fetch;
    const provider = createGithubProvider({ repository, fetch: abortingFetch });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({ reason: 'timeout' });
  });

  test('reports a network failure for other fetch errors', async () => {
    const failingFetch = (async () => {
      throw new TypeError('socket closed');
    }) as unknown as typeof fetch;
    const provider = createGithubProvider({ repository, fetch: failingFetch });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({ reason: 'network' });
  });

  test('throws an invalid_body error when the body is not JSON', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(() => new Response('<html>oops</html>', { status: 200 })),
    });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({ reason: 'invalid_body' });
  });

  test('throws an invalid_body error when the body has an unexpected shape', async () => {
    const provider = createGithubProvider({
      repository,
      fetch: createStubFetch(() => jsonResponse({ unexpected: true })),
    });

    await expect(provider.fetchCodeStats()).rejects.toMatchObject({ reason: 'invalid_body' });
  });
});
