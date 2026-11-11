import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import type { SessionStore } from './sessions';

const unauthorized: ApiErrorBody = { error: 'UNAUTHORIZED' };
const forbidden: ApiErrorBody = { error: 'FORBIDDEN' };

export function requireSession(sessions: SessionStore, cookieName: string) {
  return createMiddleware(async (c, next) => {
    const token = getCookie(c, cookieName);
    if (!token || !(await sessions.isValid(token))) {
      return c.json(unauthorized, 401);
    }
    await next();
  });
}

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'DELETE']);

export function requireSameOrigin(allowedOrigins: string[]) {
  return createMiddleware(async (c, next) => {
    if (UNSAFE_METHODS.has(c.req.method)) {
      const origin = c.req.header('origin');
      if (!origin || !allowedOrigins.includes(origin)) {
        return c.json(forbidden, 403);
      }
    }
    await next();
  });
}
