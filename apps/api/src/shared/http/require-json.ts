import { createMiddleware } from 'hono/factory';
import { InvalidInputError } from './api-errors';

export const requireJson = createMiddleware(async function requireJson(c, next) {
  const contentType = c.req.header('content-type') ?? '';

  if (c.req.raw.body !== null && !/^application\/json\b/i.test(contentType)) {
    throw new InvalidInputError();
  }

  await next();
});
