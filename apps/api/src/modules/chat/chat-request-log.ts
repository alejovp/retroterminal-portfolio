import { createMiddleware } from 'hono/factory';
import type { ChatFinishReason } from '@portfolio/shared/chat-stream';
import type { LogEntry, RequestLog, TokenUsage } from '../../shared/logging/request-log';

export type ChatReplyLogFields = {
  status: number;
  usage?: TokenUsage;
  finishReason?: ChatFinishReason;
  empty?: boolean;
};

export type LogChatReply = (fields: ChatReplyLogFields) => void;

declare module 'hono' {
  interface ContextVariableMap {
    logChatReply: LogChatReply;
  }
}

const CHAT_ROUTE = '/api/chat';

export function createChatRequestLog(log: RequestLog | undefined, now: () => number) {
  return createMiddleware(async function logChatRequest(c, next) {
    const startedAt = now();
    let logged = false;

    function writeEntry(entry: LogEntry) {
      if (logged) {
        return;
      }

      logged = true;
      log?.(entry);
    }

    function logChatReply({ status, usage, finishReason, empty }: ChatReplyLogFields) {
      const entry: LogEntry = { route: CHAT_ROUTE, status, latencyMs: now() - startedAt };

      if (usage) {
        entry.usage = usage;
      }

      if (finishReason) {
        entry.finishReason = finishReason;
      }

      if (empty) {
        entry.empty = true;
      }

      writeEntry(entry);
    }

    c.set('logChatReply', logChatReply);

    await next();

    if (c.res.status === 200) {
      return;
    }

    const entry: LogEntry = {
      route: CHAT_ROUTE,
      status: c.res.status,
      latencyMs: now() - startedAt,
    };

    const error = c.get('errorTag');
    if (error) {
      entry.error = error;
    }

    writeEntry(entry);
  });
}
