import { timingSafeEqual } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { validator } from 'hono/validator';
import { z } from 'zod';
import { aboutSchema, projectInputSchema } from '@portfolio/shared';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import { cookieSecure, sessionCookieName } from '../auth/cookies';
import { requireSameOrigin, requireSession } from '../auth/middleware';
import type { PasskeyService } from '../auth/passkeys';
import type { SessionStore } from '../auth/sessions';
import { clientIp } from '../client-ip';
import type { RateLimiter } from '../chat/rate-limit';
import type { ContentRepository } from '../content/repository';

export type AdminDeps = {
  content: ContentRepository;
  sessions: SessionStore;
  passkeys: PasskeyService;
  authLimiter: RateLimiter;
  adminSetupToken?: string;
  webauthnOrigin: string;
  allowedOrigins: string[];
  log?: (entry: { route: string; status: number; latencyMs: number }) => void;
  now?: () => number;
};

export const AUTH_RATE_WINDOWS = [{ ms: 15 * 60_000, max: 10 }];

const SESSION_MAX_AGE = 7 * 86_400;
const CHALLENGE_MAX_AGE = 300;
const CHALLENGE_COOKIE = 'challenge_id';
const CHALLENGE_PATH = '/api/admin';

const invalid: ApiErrorBody = { error: 'INVALID_INPUT' };
const forbidden: ApiErrorBody = { error: 'FORBIDDEN' };
const notFound: ApiErrorBody = { error: 'NOT_FOUND' };
const rateLimited: ApiErrorBody = { error: 'RATE_LIMITED' };

const responseObject = z.looseObject({ id: z.string() });
const registerOptionsSchema = z.object({
  token: z.string(),
  label: z.string().trim().min(1).max(40),
});
const registerVerifySchema = z.object({ token: z.string(), response: responseObject });
const loginVerifySchema = z.object({ response: responseObject });

function tokensMatch(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function body<T extends z.ZodType>(schema: T) {
  return validator('json', (value, c) => {
    const parsed = schema.safeParse(value);
    if (!parsed.success) return c.json(invalid, 400);
    return parsed.data as z.output<T>;
  });
}

export function createAdminRoutes(deps: AdminDeps) {
  const { content, sessions, passkeys, authLimiter, adminSetupToken, allowedOrigins, log } = deps;
  const now = deps.now ?? Date.now;
  const origin = new URL(deps.webauthnOrigin).origin;
  const sessionName = sessionCookieName(origin);
  const secure = cookieSecure(origin);

  const startSession = async (c: Context) => {
    const token = await sessions.create();
    setCookie(c, sessionName, token, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
      secure,
    });
  };

  const setChallenge = (c: Context, challengeId: string) =>
    setCookie(c, CHALLENGE_COOKIE, challengeId, {
      httpOnly: true,
      sameSite: 'Strict',
      path: CHALLENGE_PATH,
      maxAge: CHALLENGE_MAX_AGE,
      secure,
    });

  const takeChallenge = (c: Context) => {
    const id = getCookie(c, CHALLENGE_COOKIE);
    if (id) deleteCookie(c, CHALLENGE_COOKIE, { path: CHALLENGE_PATH, secure });
    return id;
  };

  const limitBody = bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.json(invalid, 413) });

  const requireJson = createMiddleware(async (c, next) => {
    const type = c.req.header('content-type') ?? '';
    if (c.req.raw.body !== null && !/^application\/json\b/i.test(type)) {
      return c.json(invalid, 400);
    }
    await next();
  });

  const authLimit = createMiddleware(async (c, next) => {
    const verdict = authLimiter.check(clientIp(c));
    if (!verdict.ok) {
      c.header('Retry-After', String(verdict.retryAfterSeconds));
      return c.json(rateLimited, 429);
    }
    await next();
  });

  const setupOpen = createMiddleware(async (c, next) => {
    if (!adminSetupToken) return c.json(notFound, 404);
    await next();
  });

  const session = requireSession(sessions, sessionName);

  return new Hono()
    .use(
      '*',
      createMiddleware(async (c, next) => {
        const started = now();
        await next();
        log?.({ route: c.req.routePath, status: c.res.status, latencyMs: now() - started });
      }),
    )
    .use('*', requireSameOrigin(allowedOrigins), limitBody, requireJson)
    .get('/session', async (c) => {
      const token = getCookie(c, sessionName);
      return c.json({
        authenticated: token ? await sessions.isValid(token) : false,
        canRegister: Boolean(adminSetupToken),
      });
    })
    .post(
      '/passkeys/register/options',
      authLimit,
      setupOpen,
      body(registerOptionsSchema),
      async (c) => {
        const { token, label } = c.req.valid('json');
        if (!tokensMatch(token, adminSetupToken!)) return c.json(forbidden, 403);
        const { options, challengeId } = await passkeys.registrationOptions(label);
        setChallenge(c, challengeId);
        return c.json(options);
      },
    )
    .post(
      '/passkeys/register/verify',
      authLimit,
      setupOpen,
      body(registerVerifySchema),
      async (c) => {
        const { token, response } = c.req.valid('json');
        if (!tokensMatch(token, adminSetupToken!)) return c.json(forbidden, 403);
        const challengeId = takeChallenge(c);
        if (!challengeId) return c.json(invalid, 400);
        if ((await passkeys.register(challengeId, response)) !== 'ok') return c.json(invalid, 400);
        await startSession(c);
        return c.json({ ok: true });
      },
    )
    .post('/login/options', authLimit, async (c) => {
      const result = await passkeys.loginOptions();
      if (result === 'none') return c.json(notFound, 404);
      setChallenge(c, result.challengeId);
      return c.json(result.options);
    })
    .post('/login/verify', authLimit, body(loginVerifySchema), async (c) => {
      const { response } = c.req.valid('json');
      const challengeId = takeChallenge(c);
      if (!challengeId) return c.json(invalid, 400);
      if ((await passkeys.login(challengeId, response)) !== 'ok') return c.json(invalid, 400);
      await startSession(c);
      return c.json({ ok: true });
    })
    .post('/logout', async (c) => {
      const token = getCookie(c, sessionName);
      if (token) await sessions.destroy(token);
      deleteCookie(c, sessionName, { path: '/', secure });
      return c.body(null, 204);
    })
    .post('/projects', session, body(projectInputSchema), async (c) =>
      c.json(await content.createProject(c.req.valid('json')), 201),
    )
    .put('/projects/:id', session, body(projectInputSchema), async (c) => {
      const project = await content.updateProject(c.req.param('id'), c.req.valid('json'));
      if (!project) return c.json(notFound, 404);
      return c.json(project, 200);
    })
    .delete('/projects/:id', session, async (c) => {
      if (!(await content.deleteProject(c.req.param('id')))) return c.json(notFound, 404);
      return c.body(null, 204);
    })
    .put('/about', session, body(aboutSchema), async (c) =>
      c.json(await content.saveAbout(c.req.valid('json')), 200),
    );
}
