import { DrizzleQueryError } from 'drizzle-orm/errors';

export type ErrorTag = 'db' | 'internal';

declare module 'hono' {
  interface ContextVariableMap {
    errorTag: ErrorTag;
  }
}

export function classifyError(error: unknown): ErrorTag {
  return error instanceof DrizzleQueryError ? 'db' : 'internal';
}
