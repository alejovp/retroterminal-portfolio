import { Hono } from 'hono';
import { chatRequestSchema } from '@portfolio/shared';
import { limitBodySize } from '../../shared/http/body-limit';
import { jsonBody } from '../../shared/http/json-body';
import type { RequestLog } from '../../shared/logging/request-log';
import { limitByClientIp } from '../../shared/rate-limit/limit-by-client-ip';
import type { RateLimiter } from '../../shared/rate-limit/rate-limiter';
import { createChatRequestLog, type ChatReplyLogFields } from './chat-request-log';
import { createChatResponseStream, type ChatStreamOutcome } from './chat-response-stream';
import type { ChatService } from './chat.service';

export type ChatRoutesDeps = {
  chatService: ChatService;
  limiter: RateLimiter;
  log: RequestLog | undefined;
  now: () => number;
  heartbeatMs: number;
  chatModelName: string;
};

export function createChatRoutes({
  chatService,
  limiter,
  log,
  now,
  heartbeatMs,
  chatModelName,
}: ChatRoutesDeps) {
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

      function logReply({ status, sentText, details }: ChatStreamOutcome) {
        const replyWasEmpty = status === 200 && !sentText;
        const fields: ChatReplyLogFields = { status, empty: replyWasEmpty };

        if (details?.usage) {
          fields.usage = details.usage;
        }

        if (details && details.finishReason !== 'stop') {
          fields.finishReason = details.finishReason;
        }

        logChatReply(fields);
      }

      const reply = chatService.startReply(messages, providerAbort.signal);

      const stream = createChatResponseStream({
        reply,
        heartbeatMs,
        now,
        fallbackModel: chatModelName,
        onFinish: logReply,
        onCancel: () => providerAbort.abort(),
      });

      return c.body(stream, 200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      });
    },
  );
}
