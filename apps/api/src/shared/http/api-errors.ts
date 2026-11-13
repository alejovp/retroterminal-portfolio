import { DrizzleQueryError } from 'drizzle-orm/errors';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiErrorCode } from '@portfolio/shared/limits';

export type ErrorTag = 'db' | 'internal';

declare module 'hono' {
  interface ContextVariableMap {
    errorTag: ErrorTag;
  }
}

export function classifyError(error: unknown): ErrorTag {
  return error instanceof DrizzleQueryError ? 'db' : 'internal';
}

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: ContentfulStatusCode;

  constructor(code: ApiErrorCode, status: ContentfulStatusCode) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export class InvalidInputError extends AppError {
  constructor(status: 400 | 413 = 400) {
    super('INVALID_INPUT', status);
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super('UNAUTHORIZED', 401);
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super('FORBIDDEN', 403);
  }
}

export class NotFoundError extends AppError {
  constructor() {
    super('NOT_FOUND', 404);
  }
}

export class RateLimitedError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super('RATE_LIMITED', 429);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
