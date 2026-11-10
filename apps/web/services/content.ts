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
    async wakeApi(): Promise<void> {
      try {
        await client.api.health.$get();
      } catch {
        return;
      }
    },

    async getProjects(): Promise<Project[]> {
      const res = await request(() => client.api.projects.$get());
      return parse<Project[]>(res);
    },

    async getAbout(): Promise<AboutData> {
      const res = await request(() => client.api.about.$get());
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

export function wakeApi(): Promise<void> {
  return getDefaultClient().wakeApi();
}

export function getProjects(): Promise<Project[]> {
  return getDefaultClient().getProjects();
}

export function getAbout(): Promise<AboutData> {
  return getDefaultClient().getAbout();
}
