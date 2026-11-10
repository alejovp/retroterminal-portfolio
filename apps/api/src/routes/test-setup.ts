import { createApp, type LogEntry } from '../app';
import { createChallengeStore } from '../auth/challenges';
import { createPasskeyService, type WebAuthnVerifier } from '../auth/passkeys';
import { createSessionStore } from '../auth/sessions';
import { createRateLimiter } from '../chat/rate-limit';
import type { ChatProvider } from '../chat/provider';
import { createContentRepository } from '../content/repository';
import { createTestDb } from '../db/test-db';

export const ORIGIN = 'https://site.dev';
export const SETUP_TOKEN = 'setup-token-0123456789-0123456789-abcd';

const verifier = {
  generateRegistrationOptions: async () => ({ challenge: 'reg-challenge' }),
  verifyRegistrationResponse: async () => ({
    verified: true,
    registrationInfo: {
      credential: { id: 'cred-1', publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: [] },
    },
  }),
  generateAuthenticationOptions: async () => ({ challenge: 'auth-challenge' }),
  verifyAuthenticationResponse: async () => ({
    verified: true,
    authenticationInfo: { newCounter: 1 },
  }),
} as unknown as WebAuthnVerifier;

const provider: ChatProvider = {
  stream: async function* () {
    yield 'ok';
  },
};

export async function setupApp(
  opts: {
    adminSetupToken?: string | null;
    webauthnOrigin?: string;
    now?: () => number;
    authWindows?: { ms: number; max: number }[];
  } = {},
) {
  const db = await createTestDb();
  const logs: LogEntry[] = [];
  const now = opts.now ?? Date.now;
  const content = createContentRepository(db);
  const sessions = createSessionStore(db, { now });
  const webauthnOrigin = opts.webauthnOrigin ?? 'http://localhost:3000';
  const token = opts.adminSetupToken === null ? undefined : (opts.adminSetupToken ?? SETUP_TOKEN);
  const app = createApp({
    provider,
    knowledge: 'k',
    allowedOrigins: [ORIGIN],
    limiter: createRateLimiter(),
    content,
    sessions,
    passkeys: createPasskeyService({
      db,
      challenges: createChallengeStore(),
      rpId: 'site.dev',
      origin: new URL(webauthnOrigin).origin,
      verifier,
    }),
    authLimiter: createRateLimiter(opts.authWindows ? { windows: opts.authWindows } : {}),
    ...(token ? { adminSetupToken: token } : {}),
    webauthnOrigin,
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
