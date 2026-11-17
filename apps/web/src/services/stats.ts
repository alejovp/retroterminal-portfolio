import { hc } from 'hono/client';
import type { AppType } from '@portfolio/api';
import { statsResponseSchema, type StatsResponse } from '@portfolio/shared/stats';
import { ApiError, defaultBaseUrl, request } from './api-error';

export function createStatsClient(options: { baseUrl: string; fetch?: typeof fetch }) {
  const client = hc<AppType>(options.baseUrl, options.fetch ? { fetch: options.fetch } : undefined);

  return {
    async getStats(signal?: AbortSignal): Promise<StatsResponse> {
      const res = await request(() => client.api.stats.$get(undefined, { init: { signal } }));

      let body: unknown;

      try {
        body = await res.json();
      } catch {
        throw new ApiError('UPSTREAM_ERROR');
      }

      const parsed = statsResponseSchema.safeParse(body);

      if (!parsed.success) {
        throw new ApiError('UPSTREAM_ERROR');
      }

      return parsed.data;
    },
  };
}

let defaultClient: ReturnType<typeof createStatsClient> | undefined;

function getDefaultClient() {
  if (!defaultClient) {
    defaultClient = createStatsClient({ baseUrl: defaultBaseUrl() });
  }

  return defaultClient;
}

export function getStats(signal?: AbortSignal): Promise<StatsResponse> {
  return getDefaultClient().getStats(signal);
}
