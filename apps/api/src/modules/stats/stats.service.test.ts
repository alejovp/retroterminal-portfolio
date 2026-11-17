import { describe, expect, test } from 'bun:test';
import type { ChatStats, CodeStats } from '@portfolio/shared/stats';
import type { ChatEventsRepository } from './chat-events.repository';
import type { GithubProvider } from './github-provider';
import { createStatsService } from './stats.service';

const chatStats: ChatStats = {
  questionsAnswered: 4,
  averageThinkingMs: 1200,
  tokensServed: 900,
  lastQuestionAt: '2026-11-16T09:00:00.000Z',
  days: [],
};

const codeStats: CodeStats = {
  commits: 12,
  lastCommitAt: '2026-11-16T08:00:00.000Z',
  ciStatus: 'passing',
};

function setup(githubBehavior: () => Promise<CodeStats> = async () => codeStats) {
  let currentTime = 1_000_000;
  let summarizeCalls = 0;
  let githubCalls = 0;
  let failures = 0;

  const chatEvents: ChatEventsRepository = {
    record: async () => {},
    summarize: async () => {
      summarizeCalls += 1;

      return chatStats;
    },
  };

  const github: GithubProvider = {
    fetchCodeStats: async () => {
      githubCalls += 1;

      return githubBehavior();
    },
  };

  const service = createStatsService({
    chatEvents,
    github,
    now: () => currentTime,
    onGithubFailure: () => {
      failures += 1;
    },
  });

  return {
    service,
    advance: (milliseconds: number) => {
      currentTime += milliseconds;
    },
    counts: () => ({ summarizeCalls, githubCalls, failures }),
  };
}

describe('stats service', () => {
  test('caches chat stats for 60 s', async () => {
    const { service, advance, counts } = setup();

    await service.getStats();
    advance(59_999);
    await service.getStats();
    expect(counts().summarizeCalls).toBe(1);

    advance(1);
    await service.getStats();
    expect(counts().summarizeCalls).toBe(2);
  });

  test('caches GitHub for 10 minutes', async () => {
    const { service, advance, counts } = setup();

    await service.getStats();
    advance(599_999);
    await service.getStats();
    expect(counts().githubCalls).toBe(1);

    advance(1);
    await service.getStats();
    expect(counts().githubCalls).toBe(2);
  });

  test('serves the last good GitHub stats when GitHub fails', async () => {
    let shouldFail = false;
    const { service, advance, counts } = setup(async () => {
      if (shouldFail) {
        throw new Error('down');
      }

      return codeStats;
    });

    await service.getStats();
    shouldFail = true;
    advance(600_000);

    const stats = await service.getStats();

    expect(stats.code).toEqual(codeStats);
    expect(counts().failures).toBe(1);
  });

  test('serves code: null when GitHub fails with nothing cached', async () => {
    const { service } = setup(async () => {
      throw new Error('down');
    });

    const stats = await service.getStats();

    expect(stats.code).toBeNull();
    expect(stats.chat).toEqual(chatStats);
  });

  test('waits 60 s before asking GitHub again after a failure', async () => {
    const { service, advance, counts } = setup(async () => {
      throw new Error('down');
    });

    await service.getStats();
    advance(59_999);
    await service.getStats();
    expect(counts().githubCalls).toBe(1);

    advance(1);
    await service.getStats();
    expect(counts().githubCalls).toBe(2);
    expect(counts().failures).toBe(2);
  });

  test('shares one GitHub request between concurrent calls', async () => {
    const { service, counts } = setup();

    await Promise.all([service.getStats(), service.getStats(), service.getStats()]);

    expect(counts().githubCalls).toBe(1);
  });
});
