import { createMiddleware } from 'hono/factory';
import type { ChatFinishReason } from '@portfolio/shared/chat-stream';
import type { ErrorTag } from '../http/api-errors';

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens?: number;
  cachedInputTokens?: number;
};

export type LogEntry = {
  route: string;
  status: number;
  latencyMs: number;
  usage?: TokenUsage;
  finishReason?: ChatFinishReason;
  empty?: true;
  error?: ErrorTag;
  event?: 'chat_event_failed' | 'github_failed';
  reason?: number | string;
};

export type RequestLog = (entry: LogEntry) => void;

export function createRequestLogger(log: RequestLog | undefined, now: () => number) {
  return createMiddleware(async function logRequest(c, next) {
    const startedAt = now();

    await next();

    const entry: LogEntry = {
      route: c.req.routePath,
      status: c.res.status,
      latencyMs: now() - startedAt,
    };

    const error = c.get('errorTag');
    if (error) {
      entry.error = error;
    }

    log?.(entry);
  });
}
