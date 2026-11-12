import { hc } from 'hono/client';
import type { AppType } from '@portfolio/api';
import type { AboutData, Project } from '@portfolio/shared/content-types';
import { ApiError, defaultBaseUrl, request } from './api-error';

async function parse<T>(res: { json(): Promise<unknown> }): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError('UPSTREAM_ERROR');
  }
}

export function createContentClient(opts: { baseUrl: string; fetch?: typeof fetch }) {
  const client = hc<AppType>(opts.baseUrl, opts.fetch ? { fetch: opts.fetch } : undefined);

  return {
    async wakeApi(signal?: AbortSignal): Promise<void> {
      try {
        await client.api.health.$get(undefined, { init: { signal } });
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
      }
    },

    async getProjects(signal?: AbortSignal): Promise<Project[]> {
      const res = await request(() => client.api.projects.$get(undefined, { init: { signal } }));
      return parse<Project[]>(res);
    },

    async getAbout(signal?: AbortSignal): Promise<AboutData> {
      const res = await request(() => client.api.about.$get(undefined, { init: { signal } }));
      return parse<AboutData>(res);
    },
  };
}

let defaultClient: ReturnType<typeof createContentClient> | undefined;

function getDefaultClient() {
  if (!defaultClient) {
    defaultClient = createContentClient({ baseUrl: defaultBaseUrl() });
  }
  return defaultClient;
}

export function wakeApi(signal?: AbortSignal): Promise<void> {
  return getDefaultClient().wakeApi(signal);
}

export function getProjects(signal?: AbortSignal): Promise<Project[]> {
  return getDefaultClient().getProjects(signal);
}

export function getAbout(signal?: AbortSignal): Promise<AboutData> {
  return getDefaultClient().getAbout(signal);
}
