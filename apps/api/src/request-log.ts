import { createMiddleware } from 'hono/factory';
import type { ChatUsage } from './chat/provider';
import type { ErrorTag } from './errors';

export type LogEntry = {
  route: string;
  status: number;
  latencyMs: number;
  usage?: ChatUsage;
  empty?: true;
  error?: ErrorTag;
};

export function createRequestLogger(log: ((e: LogEntry) => void) | undefined, now: () => number) {
  return createMiddleware(async (c, next) => {
    const started = now();
    await next();
    const error = c.get('errorTag');
    log?.({
      route: c.req.routePath,
      status: c.res.status,
      latencyMs: now() - started,
      ...(error ? { error } : {}),
    });
  });
}
