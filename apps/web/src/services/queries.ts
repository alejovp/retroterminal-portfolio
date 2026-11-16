import { queryOptions } from '@tanstack/react-query';
import type { AboutData, Project, SessionState } from '@portfolio/shared/content-types';
import type { StatsResponse } from '@portfolio/shared/stats';
import { ApiError } from './api-error';
import { getAbout, getProjects, wakeApi } from './content';
import { getSession } from './admin';
import { getStats } from './stats';
import { REQUEST_TIMEOUT_MS, runWithTimeout } from './query-client';

export const queryKeys = {
  projects: ['projects'],
  about: ['about'],
  session: ['admin', 'session'],
  health: ['health'],
  stats: ['stats'],
} as const;

export function createHealthQuery(
  wake: (signal: AbortSignal) => Promise<void>,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
) {
  return queryOptions({
    queryKey: queryKeys.health,
    queryFn: async ({ signal }) => {
      await runWithTimeout(signal, timeoutMs, wake);
      return true;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

export const healthQuery = createHealthQuery(wakeApi);

export type QueryDeps = {
  getProjects: (signal?: AbortSignal) => Promise<Project[]>;
  getAbout: (signal?: AbortSignal) => Promise<AboutData>;
  getSession: (signal?: AbortSignal) => Promise<SessionState>;
  getStats: (signal?: AbortSignal) => Promise<StatsResponse>;
};

export function createQueries(deps: QueryDeps, timeoutMs: number = REQUEST_TIMEOUT_MS) {
  return {
    projectsQuery: queryOptions({
      queryKey: queryKeys.projects,
      queryFn: ({ signal }) => runWithTimeout(signal, timeoutMs, deps.getProjects),
    }),
    aboutQuery: queryOptions({
      queryKey: queryKeys.about,
      queryFn: async ({ signal }): Promise<AboutData | null> => {
        try {
          return await runWithTimeout(signal, timeoutMs, deps.getAbout);
        } catch (error) {
          if (error instanceof ApiError && error.code === 'NOT_FOUND') {
            return null;
          }
          throw error;
        }
      },
    }),
    sessionQuery: queryOptions({
      queryKey: queryKeys.session,
      staleTime: 0,
      queryFn: ({ signal }) => runWithTimeout(signal, timeoutMs, deps.getSession),
    }),
    statsQuery: queryOptions({
      queryKey: queryKeys.stats,
      staleTime: 60_000,
      queryFn: ({ signal }) => runWithTimeout(signal, timeoutMs, deps.getStats),
    }),
  };
}

export const { projectsQuery, aboutQuery, sessionQuery, statsQuery } = createQueries({
  getProjects,
  getAbout,
  getSession,
  getStats,
});
