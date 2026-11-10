import { createApp, type LogEntry } from '../app';
import { createSessionStore, credentialFingerprint } from '../auth/sessions';
import { createRateLimiter } from '../chat/rate-limit';
import type { ChatProvider } from '../chat/provider';
import { createContentRepository, type ContentRepository } from '../content/repository';
import { createTestDb } from '../db/test-db';

export const ORIGIN = 'https://site.dev';
export const PASSWORD = 'correct horse battery';
export const PASSWORD_HASH = await Bun.password.hash(PASSWORD, {
  algorithm: 'argon2id',
  memoryCost: 4096,
  timeCost: 2,
});

const provider: ChatProvider = {
  stream: async function* () {
    yield 'ok';
  },
};

export async function setupApp(
  opts: {
    adminPasswordHash?: string | null;
    siteOrigin?: string;
    now?: () => number;
    authWindows?: { ms: number; max: number }[];
    wrapContent?: (content: ContentRepository) => ContentRepository;
  } = {},
) {
  const db = await createTestDb();
  const logs: LogEntry[] = [];
  const now = opts.now ?? Date.now;
  const realContent = createContentRepository(db);
  const content = opts.wrapContent ? opts.wrapContent(realContent) : realContent;
  const siteOrigin = opts.siteOrigin ?? 'http://localhost:3000';
  const hash =
    opts.adminPasswordHash === null ? undefined : (opts.adminPasswordHash ?? PASSWORD_HASH);
  const sessions = createSessionStore(db, {
    now,
    credentialFingerprint: hash ? credentialFingerprint(hash) : undefined,
  });
  const app = createApp({
    provider,
    knowledge: 'k',
    allowedOrigins: [ORIGIN],
    limiter: createRateLimiter(),
    content,
    sessions,
    authLimiter: createRateLimiter(opts.authWindows ? { windows: opts.authWindows } : {}),
    ...(hash ? { adminPasswordHash: hash } : {}),
    siteOrigin,
    log: (e) => logs.push(e),
    now,
  });

  const request = (
    path: string,
    init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
  ) =>
    app.request(path, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        Origin: ORIGIN,
        ...init.headers,
      },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });

  const cookieOf = (res: Response, name: string) => {
    const line = res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
    return line ? line.split(';')[0]! : null;
  };

  return { app, db, content, sessions, logs, request, cookieOf };
}

export async function sessionCookie(
  ctx: Awaited<ReturnType<typeof setupApp>>,
  name = 'session',
) {
  return `${name}=${await ctx.sessions.create()}`;
}
