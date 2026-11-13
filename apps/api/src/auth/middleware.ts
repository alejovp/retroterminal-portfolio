import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import type { SessionStore } from './sessions';

const unauthorized: ApiErrorBody = { error: 'UNAUTHORIZED' };

export function requireSession(sessions: SessionStore, cookieName: string) {
  return createMiddleware(async (c, next) => {
    const token = getCookie(c, cookieName);
    if (!token || !(await sessions.isValid(token))) {
      return c.json(unauthorized, 401);
    }
    await next();
  });
}
