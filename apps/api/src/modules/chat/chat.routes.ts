import { Hono } from 'hono';
import { chatRequestSchema } from '@portfolio/shared';
import { limitBodySize } from '../../shared/http/body-limit';
import { jsonBody } from '../../shared/http/json-body';
import type { RequestLog } from '../../shared/logging/request-log';
import { limitByClientIp } from '../../shared/rate-limit/limit-by-client-ip';
import type { RateLimiter } from '../../shared/rate-limit/rate-limiter';
import type { ChatUsage } from './chat-provider';
import { createChatRequestLog, type ChatReplyLogFields } from './chat-request-log';
import { createChatResponseStream, type ChatStreamOutcome } from './chat-response-stream';
import type { ChatService } from './chat.service';

export type ChatRoutesDeps = {
  chatService: ChatService;
  limiter: RateLimiter;
  log: RequestLog | undefined;
  now: () => number;
  heartbeatMs: number;
};

export function createChatRoutes({ chatService, limiter, log, now, heartbeatMs }: ChatRoutesDeps) {
  return new Hono().post(
    '/chat',
    createChatRequestLog(log, now),
    limitBodySize,
    jsonBody(chatRequestSchema),
    limitByClientIp(limiter),
    (c) => {
      const { messages } = c.req.valid('json');
      const logChatReply = c.get('logChatReply');
      const providerAbort = new AbortController();
      const clientSignal = c.req.raw.signal;

      if (clientSignal.aborted) {
        providerAbort.abort();
      } else {
        clientSignal.addEventListener('abort', () => providerAbort.abort(), { once: true });
      }

      let usage: ChatUsage | undefined;

      function rememberUsage(reportedUsage: ChatUsage) {
        usage = reportedUsage;
      }

      function logReply({ status, sentText }: ChatStreamOutcome) {
        const replyWasEmpty = status === 200 && !sentText;
        const fields: ChatReplyLogFields = { status, empty: replyWasEmpty };

        if (usage) {
          fields.usage = usage;
        }

        logChatReply(fields);
      }

      const reply = chatService.startReply(messages, rememberUsage, providerAbort.signal);

      const stream = createChatResponseStream({
        reply,
        heartbeatMs,
        onFinish: logReply,
        onCancel: () => providerAbort.abort(),
      });

      return c.body(stream, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
    },
  );
}
