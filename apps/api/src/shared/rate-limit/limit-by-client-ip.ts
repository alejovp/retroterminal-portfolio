import { createMiddleware } from 'hono/factory';
import { clientIp } from '../http/client-ip';
import { RateLimitedError } from '../http/api-errors';
import type { RateLimiter } from './rate-limiter';

export function limitByClientIp(limiter: RateLimiter) {
  return createMiddleware(async function limitByClientIp(c, next) {
    const verdict = limiter.check(clientIp(c));

    if (!verdict.ok) {
      throw new RateLimitedError(verdict.retryAfterSeconds);
    }

    await next();
  });
}
