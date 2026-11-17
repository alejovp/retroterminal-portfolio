import type { ChatStats, CodeStats, StatsResponse } from '@portfolio/shared/stats';
import type { ChatEventsRepository } from './chat-events.repository';
import {
  GithubRequestError,
  type GithubFailureReason,
  type GithubProvider,
} from './github-provider';

export type StatsService = {
  getStats(): Promise<StatsResponse>;
};

export type StatsServiceDeps = {
  chatEvents: ChatEventsRepository;
  github: GithubProvider;
  now: () => number;
  onGithubFailure?: (reason: GithubFailureReason) => void;
};

export const CHAT_STATS_TTL_MS = 60_000;
export const GITHUB_STATS_TTL_MS = 600_000;
export const GITHUB_RETRY_DELAY_MS = 60_000;

type CachedValue<Value> = {
  value: Value;
  fetchedAt: number;
};

export function createStatsService(deps: StatsServiceDeps): StatsService {
  let cachedChat: CachedValue<ChatStats> | null = null;
  let cachedGithub: CachedValue<CodeStats> | null = null;
  let githubRetryAt = 0;
  let githubRequest: Promise<CodeStats | null> | null = null;

  async function getChatStats(): Promise<ChatStats> {
    const currentTime = deps.now();

    if (cachedChat && currentTime - cachedChat.fetchedAt < CHAT_STATS_TTL_MS) {
      return cachedChat.value;
    }

    const value = await deps.chatEvents.summarize(new Date(currentTime));
    cachedChat = { value, fetchedAt: currentTime };

    return value;
  }

  async function askGithub(): Promise<CodeStats | null> {
    try {
      const value = await deps.github.fetchCodeStats();
      cachedGithub = { value, fetchedAt: deps.now() };

      return value;
    } catch (error) {
      let reason: GithubFailureReason = 'network';

      if (error instanceof GithubRequestError) {
        reason = error.reason;
      }

      githubRetryAt = deps.now() + GITHUB_RETRY_DELAY_MS;
      deps.onGithubFailure?.(reason);

      return cachedGithub?.value ?? null;
    } finally {
      githubRequest = null;
    }
  }

  function getCodeStats(): Promise<CodeStats | null> {
    if (githubRequest) {
      return githubRequest;
    }

    const currentTime = deps.now();

    if (cachedGithub && currentTime - cachedGithub.fetchedAt < GITHUB_STATS_TTL_MS) {
      return Promise.resolve(cachedGithub.value);
    }

    if (currentTime < githubRetryAt) {
      return Promise.resolve(cachedGithub?.value ?? null);
    }

    githubRequest = askGithub();

    return githubRequest;
  }

  return {
    async getStats() {
      const [chat, code] = await Promise.all([getChatStats(), getCodeStats()]);

      return { chat, code };
    },
  };
}
