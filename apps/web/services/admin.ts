import { hc } from 'hono/client';
import type { AppType } from '@portfolio/api';
import type {
  AboutData,
  Project,
  ProjectInput,
  SessionState,
} from '@portfolio/shared/content-types';
import { ApiError, defaultBaseUrl, request } from './api-error';

async function parse<T>(res: { json(): Promise<unknown> }): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError('UPSTREAM_ERROR');
  }
}

export function createAdminClient(opts: {
  baseUrl: string;
  fetch?: typeof fetch;
}) {
  const client = hc<AppType>(opts.baseUrl, {
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
    init: { credentials: 'include' },
  });

  return {
    async getSession(signal?: AbortSignal): Promise<SessionState> {
      const res = await request(() =>
        client.api.admin.session.$get(undefined, { init: { credentials: 'include', signal } }),
      );
      return parse<SessionState>(res);
    },

    async loginWithPassword(password: string): Promise<void> {
      await request(() => client.api.admin.login.$post({ json: { password } }));
    },

    async logout(): Promise<void> {
      await request(() => client.api.admin.logout.$post());
    },

    async createProject(input: ProjectInput): Promise<Project> {
      const res = await request(() => client.api.admin.projects.$post({ json: input }));
      return parse<Project>(res);
    },

    async updateProject(id: string, input: ProjectInput): Promise<Project> {
      const res = await request(() =>
        client.api.admin.projects[':id'].$put({ param: { id }, json: input }),
      );
      return parse<Project>(res);
    },

    async deleteProject(id: string): Promise<void> {
      await request(() => client.api.admin.projects[':id'].$delete({ param: { id } }));
    },

    async saveAbout(data: AboutData): Promise<AboutData> {
      const res = await request(() => client.api.admin.about.$put({ json: data }));
      return parse<AboutData>(res);
    },
  };
}

let defaultClient: ReturnType<typeof createAdminClient> | undefined;

function getDefaultClient() {
  if (!defaultClient) {
    defaultClient = createAdminClient({ baseUrl: defaultBaseUrl() });
  }
  return defaultClient;
}

export function getSession(signal?: AbortSignal): Promise<SessionState> {
  return getDefaultClient().getSession(signal);
}

export function loginWithPassword(password: string): Promise<void> {
  return getDefaultClient().loginWithPassword(password);
}

export function logout(): Promise<void> {
  return getDefaultClient().logout();
}

export function createProject(input: ProjectInput): Promise<Project> {
  return getDefaultClient().createProject(input);
}

export function updateProject(id: string, input: ProjectInput): Promise<Project> {
  return getDefaultClient().updateProject(id, input);
}

export function deleteProject(id: string): Promise<void> {
  return getDefaultClient().deleteProject(id);
}

export function saveAbout(data: AboutData): Promise<AboutData> {
  return getDefaultClient().saveAbout(data);
}
