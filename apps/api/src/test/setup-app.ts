import { createApp, type AppDeps, type LogEntry } from '../app';
import { createSessionRepository, credentialFingerprint } from '../modules/auth/session.repository';
import { createRateLimiter, type RateLimitWindow } from '../shared/rate-limit/rate-limiter';
import type { ChatProvider } from '../modules/chat/chat-provider';
import {
  createContentRepository,
  type ContentRepository,
} from '../modules/content/content.repository';
import { createTestDb } from '../db/test-db';
import {
  createChatEventsRepository,
  type ChatEventsRepository,
} from '../modules/stats/chat-events.repository';
import type { GithubProvider } from '../modules/stats/github-provider';

export const ORIGIN = 'https://site.dev';
export const PASSWORD = 'correct horse battery';
export const PASSWORD_HASH = await Bun.password.hash(PASSWORD, {
  algorithm: 'argon2id',
  memoryCost: 4096,
  timeCost: 2,
});

const defaultGithub: GithubProvider = {
  fetchCodeStats: async () => ({
    commits: 3,
    lastCommitAt: '2026-11-16T10:00:00.000Z',
    ciStatus: 'passing',
  }),
};

const provider: ChatProvider = {
  stream: async function* () {
    yield { type: 'text', text: 'ok' };
  },
};

type SetupAppOptions = {
  adminPasswordHash?: string | null;
  siteOrigin?: string;
  now?: () => number;
  authWindows?: RateLimitWindow[];
  wrapContent?: (content: ContentRepository) => ContentRepository;
  github?: GithubProvider;
  wrapChatEvents?: (repository: ChatEventsRepository) => ChatEventsRepository;
};

type RequestInitOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};

export async function setupApp(options: SetupAppOptions = {}) {
  const db = await createTestDb();
  const logs: LogEntry[] = [];
  const now = options.now ?? Date.now;
  const siteOrigin = options.siteOrigin ?? 'http://localhost:3000';

  let content = createContentRepository(db);
  if (options.wrapContent) {
    content = options.wrapContent(content);
  }

  let chatEvents = createChatEventsRepository(db);
  if (options.wrapChatEvents) {
    chatEvents = options.wrapChatEvents(chatEvents);
  }

  let adminPasswordHash: string | undefined;
  if (options.adminPasswordHash === undefined) {
    adminPasswordHash = PASSWORD_HASH;
  } else if (options.adminPasswordHash !== null) {
    adminPasswordHash = options.adminPasswordHash;
  }

  const sessions = createSessionRepository(db, {
    now,
    credentialFingerprint: adminPasswordHash ? credentialFingerprint(adminPasswordHash) : undefined,
  });

  const deps: AppDeps = {
    provider,
    knowledge: 'k',
    chatModelName: 'test-model',
    allowedOrigins: [ORIGIN],
    limiter: createRateLimiter(),
    content,
    sessions,
    chatEvents,
    github: options.github ?? defaultGithub,
    authLimiter: createRateLimiter({ windows: options.authWindows }),
    siteOrigin,
    log: (entry) => logs.push(entry),
    now,
  };

  if (adminPasswordHash) {
    deps.adminPasswordHash = adminPasswordHash;
  }

  const app = createApp(deps);

  function request(path: string, init: RequestInitOptions = {}) {
    const headers: Record<string, string> = {};

    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    headers.Origin = ORIGIN;
    Object.assign(headers, init.headers);

    const requestInit: RequestInit = { method: init.method ?? 'GET', headers };

    if (init.body !== undefined) {
      requestInit.body = JSON.stringify(init.body);
    }

    return app.request(path, requestInit);
  }

  function cookieOf(res: Response, name: string) {
    const setCookie = res.headers.getSetCookie().find((cookie) => cookie.startsWith(`${name}=`));
    if (!setCookie) {
      return null;
    }

    return setCookie.split(';')[0]!;
  }

  return { app, db, content, sessions, chatEvents, logs, request, cookieOf };
}

export async function sessionCookie(ctx: Awaited<ReturnType<typeof setupApp>>, name = 'session') {
  return `${name}=${await ctx.sessions.create()}`;
}
