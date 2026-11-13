import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import { AppError, RateLimitedError, classifyError } from './api-errors';

export function handleError(error: Error, c: Context): Response {
  if (error instanceof AppError) {
    if (error instanceof RateLimitedError) {
      c.header('Retry-After', String(error.retryAfterSeconds));
    }

    const body: ApiErrorBody = { error: error.code };

    return c.json(body, error.status);
  }

  if (error instanceof HTTPException) {
    if (error.status === 400) {
      const body: ApiErrorBody = { error: 'INVALID_INPUT' };

      return c.json(body, 400);
    }

    return error.getResponse();
  }

  c.set('errorTag', classifyError(error));

  return c.text('Internal Server Error', 500);
}
