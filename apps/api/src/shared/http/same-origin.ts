import { createMiddleware } from 'hono/factory';
import { ForbiddenError } from './api-errors';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'DELETE']);

export function requireSameOrigin(allowedOrigins: string[]) {
  return createMiddleware(async function requireSameOrigin(c, next) {
    if (UNSAFE_METHODS.has(c.req.method)) {
      const origin = c.req.header('origin');

      if (!origin || !allowedOrigins.includes(origin)) {
        throw new ForbiddenError();
      }
    }

    await next();
  });
}
