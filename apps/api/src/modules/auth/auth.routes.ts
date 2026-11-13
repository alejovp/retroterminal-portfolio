import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import { NotFoundError } from '../../shared/http/api-errors';
import { jsonBody } from '../../shared/http/json-body';
import { limitByClientIp } from '../../shared/rate-limit/limit-by-client-ip';
import type { RateLimiter } from '../../shared/rate-limit/rate-limiter';
import type { AuthService } from './auth.service';
import { deleteSessionCookie, readSessionCookie, setSessionCookie } from './session-cookie';

export type AuthRoutesDeps = {
  authService: AuthService;
  authLimiter: RateLimiter;
  siteOrigin: string;
};

const loginSchema = z.object({ password: z.string().min(1).max(256) });

export function createAuthRoutes({ authService, authLimiter, siteOrigin }: AuthRoutesDeps) {
  const requireLoginEnabled = createMiddleware(async function requireLoginEnabled(c, next) {
    if (!authService.isLoginEnabled()) {
      throw new NotFoundError();
    }

    await next();
  });

  return new Hono()
    .get('/session', async (c) => {
      const token = readSessionCookie(c, siteOrigin);

      return c.json({ authenticated: await authService.isSessionValid(token) });
    })
    .post(
      '/login',
      limitByClientIp(authLimiter),
      requireLoginEnabled,
      jsonBody(loginSchema),
      async (c) => {
        const { password } = c.req.valid('json');
        const token = await authService.login(password);
        setSessionCookie(c, siteOrigin, token);

        return c.json({ ok: true });
      },
    )
    .post('/logout', async (c) => {
      await authService.logout(readSessionCookie(c, siteOrigin));
      deleteSessionCookie(c, siteOrigin);

      return c.body(null, 204);
    });
}
