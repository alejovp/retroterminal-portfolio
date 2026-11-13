import { createMiddleware } from 'hono/factory';
import { UnauthorizedError } from '../../shared/http/api-errors';
import type { AuthService } from './auth.service';
import { readSessionCookie } from './session-cookie';

export function requireSession(authService: AuthService, siteOrigin: string) {
  return createMiddleware(async function requireSession(c, next) {
    const token = readSessionCookie(c, siteOrigin);

    if (!(await authService.isSessionValid(token))) {
      throw new UnauthorizedError();
    }

    await next();
  });
}
