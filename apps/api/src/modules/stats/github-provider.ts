import { z } from 'zod';
import type { CiStatus, CodeStats } from '@portfolio/shared/stats';

export type GithubProvider = {
  fetchCodeStats(signal?: AbortSignal): Promise<CodeStats>;
};

export type GithubProviderOptions = {
  repository: string;
  token?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

const githubApiUrl = 'https://api.github.com';
const defaultTimeoutMs = 5000;
const passingConclusions: readonly string[] = ['success'];
const failingConclusions: readonly string[] = ['failure', 'timed_out'];

const commitsSchema = z.array(
  z.object({ commit: z.object({ committer: z.object({ date: z.string() }) }) }),
);

const runsSchema = z.object({
  workflow_runs: z.array(z.object({ conclusion: z.string().nullable() })),
});

export function commitCountFromLinkHeader(link: string | null, itemsOnPage: number): number {
  if (link === null) {
    return itemsOnPage;
  }

  const lastPageMatch = link.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/);

  if (lastPageMatch === null) {
    return itemsOnPage;
  }

  return Number(lastPageMatch[1]);
}

export function ciStatusFromConclusions(conclusions: (string | null)[]): CiStatus {
  for (const conclusion of conclusions) {
    if (conclusion === null) {
      continue;
    }

    if (passingConclusions.includes(conclusion)) {
      return 'passing';
    }

    if (failingConclusions.includes(conclusion)) {
      return 'failing';
    }
  }

  return 'unknown';
}

export function createGithubProvider(options: GithubProviderOptions): GithubProvider {
  const fetchImplementation = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
  const repositoryUrl = `${githubApiUrl}/repos/${options.repository}`;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'retroterminal-portfolio-api',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  async function requestFromGithub(url: string, signal: AbortSignal): Promise<Response> {
    const response = await fetchImplementation(url, { headers, signal });

    if (!response.ok) {
      throw new Error(`GitHub answered ${response.status}`);
    }

    return response;
  }

  return {
    async fetchCodeStats(signal) {
      const signals = [AbortSignal.timeout(timeoutMs)];

      if (signal) {
        signals.push(signal);
      }

      const requestSignal = AbortSignal.any(signals);

      const [commitsResponse, runsResponse] = await Promise.all([
        requestFromGithub(`${repositoryUrl}/commits?sha=main&per_page=1`, requestSignal),
        requestFromGithub(
          `${repositoryUrl}/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=10`,
          requestSignal,
        ),
      ]);

      const commits = commitsSchema.parse(await commitsResponse.json());
      const runs = runsSchema.parse(await runsResponse.json());
      const firstCommit = commits[0];
      let lastCommitAt: string | null = null;

      if (firstCommit) {
        lastCommitAt = new Date(firstCommit.commit.committer.date).toISOString();
      }

      return {
        commits: commitCountFromLinkHeader(commitsResponse.headers.get('link'), commits.length),
        lastCommitAt,
        ciStatus: ciStatusFromConclusions(runs.workflow_runs.map((run) => run.conclusion)),
      };
    },
  };
}
