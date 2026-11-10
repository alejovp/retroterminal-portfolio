import { queryOptions } from '@tanstack/react-query';
import type { AboutData, Project, SessionState } from '@portfolio/shared/content-types';
import { ApiError } from './api-error';
import { getAbout, getProjects } from './content';
import { getSession } from './admin';
import { REQUEST_TIMEOUT_MS, withTimeout } from './query-client';

export const queryKeys = {
  projects: ['projects'],
  about: ['about'],
  session: ['admin', 'session'],
} as const;

export type QueryDeps = {
  getProjects: (signal?: AbortSignal) => Promise<Project[]>;
  getAbout: (signal?: AbortSignal) => Promise<AboutData>;
  getSession: (signal?: AbortSignal) => Promise<SessionState>;
};

export function createQueries(deps: QueryDeps, timeoutMs: number = REQUEST_TIMEOUT_MS) {
  return {
    projectsQuery: queryOptions({
      queryKey: queryKeys.projects,
      queryFn: ({ signal }) => deps.getProjects(withTimeout(signal, timeoutMs)),
    }),
    aboutQuery: queryOptions({
      queryKey: queryKeys.about,
      queryFn: async ({ signal }): Promise<AboutData | null> => {
        try {
          return await deps.getAbout(withTimeout(signal, timeoutMs));
        } catch (error) {
          if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
          throw error;
        }
      },
    }),
    sessionQuery: queryOptions({
      queryKey: queryKeys.session,
      queryFn: ({ signal }) => deps.getSession(withTimeout(signal, timeoutMs)),
    }),
  };
}

export const { projectsQuery, aboutQuery, sessionQuery } = createQueries({
  getProjects,
  getAbout,
  getSession,
});
