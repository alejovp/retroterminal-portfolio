import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { createRequestLogger, type LogEntry } from '../shared/logging/request-log';
import { z } from 'zod';
import { aboutSchema, projectInputSchema } from '@portfolio/shared';
import { cookieSecure, sessionCookieName } from '../auth/cookies';
import { requireSession } from '../auth/middleware';
import type { SessionStore } from '../auth/sessions';
import { NotFoundError, UnauthorizedError } from '../shared/http/api-errors';
import { limitBodySize } from '../shared/http/body-limit';
import { jsonBody } from '../shared/http/json-body';
import { requireJson } from '../shared/http/require-json';
import { requireSameOrigin } from '../shared/http/same-origin';
import { limitByClientIp } from '../shared/rate-limit/limit-by-client-ip';
import type { RateLimiter } from '../shared/rate-limit/rate-limiter';
import type { ContentRepository } from '../content/repository';

export type AdminDeps = {
  content: ContentRepository;
  sessions: SessionStore;
  authLimiter: RateLimiter;
  adminPasswordHash?: string;
  siteOrigin: string;
  allowedOrigins: string[];
  log?: (entry: LogEntry) => void;
  now?: () => number;
};

export const AUTH_RATE_WINDOWS = [{ ms: 15 * 60_000, max: 10 }];

const SESSION_MAX_AGE = 7 * 86_400;

const loginSchema = z.object({ password: z.string().min(1).max(256) });

export function createAdminRoutes(deps: AdminDeps) {
  const { content, sessions, authLimiter, adminPasswordHash, allowedOrigins, log } = deps;
  const now = deps.now ?? Date.now;
  const origin = new URL(deps.siteOrigin).origin;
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

  const loginOpen = createMiddleware(async (c, next) => {
    if (!adminPasswordHash) {
      throw new NotFoundError();
    }
    await next();
  });

  const session = requireSession(sessions, sessionName);

  return new Hono()
    .use('*', createRequestLogger(log, now))
    .use('*', requireSameOrigin(allowedOrigins), limitBodySize, requireJson)
    .get('/session', async (c) => {
      const token = getCookie(c, sessionName);
      return c.json({ authenticated: token ? await sessions.isValid(token) : false });
    })
    .post('/login', limitByClientIp(authLimiter), loginOpen, jsonBody(loginSchema), async (c) => {
      const { password } = c.req.valid('json');
      if (!(await Bun.password.verify(password, adminPasswordHash!))) {
        throw new UnauthorizedError();
      }
      await startSession(c);
      return c.json({ ok: true });
    })
    .post('/logout', async (c) => {
      const token = getCookie(c, sessionName);
      if (token) {
        await sessions.destroy(token);
      }
      deleteCookie(c, sessionName, { path: '/', secure });
      return c.body(null, 204);
    })
    .post('/projects', session, jsonBody(projectInputSchema), async (c) =>
      c.json(await content.createProject(c.req.valid('json')), 201),
    )
    .put('/projects/:id', session, jsonBody(projectInputSchema), async (c) => {
      const project = await content.updateProject(c.req.param('id'), c.req.valid('json'));
      if (!project) {
        throw new NotFoundError();
      }
      return c.json(project, 200);
    })
    .delete('/projects/:id', session, async (c) => {
      if (!(await content.deleteProject(c.req.param('id')))) {
        throw new NotFoundError();
      }
      return c.body(null, 204);
    })
    .put('/about', session, jsonBody(aboutSchema), async (c) =>
      c.json(await content.saveAbout(c.req.valid('json')), 200),
    );
}
