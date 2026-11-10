import { hc } from 'hono/client';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type { AppType } from '@portfolio/api';
import type {
  AboutData,
  Project,
  ProjectInput,
  SessionState,
} from '@portfolio/shared/content-types';
import { ApiError, defaultBaseUrl, request } from './api-error';

type Webauthn = {
  startRegistration: typeof startRegistration;
  startAuthentication: typeof startAuthentication;
};

async function prompt<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof Error && error.name === 'NotAllowedError') {
      throw new ApiError('AUTH_CANCELLED');
    }
    throw new ApiError('UPSTREAM_ERROR');
  }
}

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
  webauthn?: Webauthn;
}) {
  const client = hc<AppType>(opts.baseUrl, {
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
    init: { credentials: 'include' },
  });
  const webauthn: Webauthn = opts.webauthn ?? { startRegistration, startAuthentication };

  return {
    async getSession(): Promise<SessionState> {
      const res = await request(() => client.api.admin.session.$get());
      return parse<SessionState>(res);
    },

    async registerPasskey(token: string, label: string): Promise<void> {
      const optionsRes = await request(() =>
        client.api.admin.passkeys.register.options.$post({ json: { token, label } }),
      );
      const optionsJSON = await parse<Parameters<Webauthn['startRegistration']>[0]['optionsJSON']>(
        optionsRes,
      );
      const response = await prompt(() => webauthn.startRegistration({ optionsJSON }));
      await request(() =>
        client.api.admin.passkeys.register.verify.$post({
          json: { token, response: response as unknown as { id: string; [key: string]: unknown } },
        }),
      );
    },

    async loginWithPasskey(): Promise<void> {
      const optionsRes = await request(() => client.api.admin.login.options.$post());
      const optionsJSON = await parse<
        Parameters<Webauthn['startAuthentication']>[0]['optionsJSON']
      >(optionsRes);
      const response = await prompt(() => webauthn.startAuthentication({ optionsJSON }));
      await request(() =>
        client.api.admin.login.verify.$post({
          json: { response: response as unknown as { id: string; [key: string]: unknown } },
        }),
      );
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

export function getSession(): Promise<SessionState> {
  return getDefaultClient().getSession();
}

export function registerPasskey(token: string, label: string): Promise<void> {
  return getDefaultClient().registerPasskey(token, label);
}

export function loginWithPasskey(): Promise<void> {
  return getDefaultClient().loginWithPasskey();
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
