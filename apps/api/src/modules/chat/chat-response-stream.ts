import {
  CHAT_STREAM_PING,
  encodeChatEvent,
  type ChatFinishReason,
  type ChatReplyDetails,
  type ChatReplyUsage,
  type ChatStreamEvent,
} from '@portfolio/shared/chat-stream';
import { ChatQuotaExceededError, type ChatStreamPart } from './chat-provider';

export const CHAT_HEARTBEAT_MS = 10_000;

export type ChatStreamOutcome = {
  status: 200 | 429 | 502;
  sentText: boolean;
  usage?: ChatReplyUsage;
  finishReason?: ChatFinishReason;
  details?: ChatReplyDetails;
};

export type ChatResponseStreamOptions = {
  reply: AsyncIterator<ChatStreamPart>;
  heartbeatMs: number;
  now: () => number;
  fallbackModel: string;
  onFinish: (outcome: ChatStreamOutcome) => void;
  onCancel: () => void;
};

const TIMED_OUT = Symbol('timed out');

function waitAtMost<T>(promise: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMED_OUT), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function quotaExceededEvent(quotaError: ChatQuotaExceededError): ChatStreamEvent {
  const event: ChatStreamEvent = { type: 'error', error: 'QUOTA_EXCEEDED' };

  if (quotaError.resetsAt !== undefined) {
    event.resetsAt = quotaError.resetsAt;
  }

  return event;
}

function ignoreFailureUntilAwaited() {
  return undefined;
}

export function createChatResponseStream({
  reply,
  heartbeatMs,
  now,
  fallbackModel,
  onFinish,
  onCancel,
}: ChatResponseStreamOptions): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const heartbeat = encoder.encode(CHAT_STREAM_PING);

  function askModelForNextPart() {
    const request = reply.next();

    request.catch(ignoreFailureUntilAwaited);

    return request;
  }

  const askedForFirstPartAt = now();
  let nextPart: Promise<IteratorResult<ChatStreamPart>> | undefined = askModelForNextPart();
  let sentFirstHeartbeat = false;
  let finished = false;
  let sentText = false;
  let firstTextAt: number | undefined;
  let servedModel: string | undefined;
  let reportedUsage: ChatReplyUsage | undefined;
  let finishReason: ChatFinishReason | undefined;

  function finish(status: ChatStreamOutcome['status'], details?: ChatReplyDetails) {
    if (finished) {
      return;
    }

    finished = true;

    const outcome: ChatStreamOutcome = { status, sentText };

    if (reportedUsage) {
      outcome.usage = reportedUsage;
    }

    if (details) {
      outcome.details = details;
      outcome.finishReason = details.finishReason;
    } else if (finishReason) {
      outcome.finishReason = finishReason;
    }

    onFinish(outcome);
  }

  function rememberReplyDetail(part: ChatStreamPart) {
    if (part.type === 'model') {
      servedModel = part.model;
    }

    if (part.type === 'usage') {
      reportedUsage = part.usage;
    }

    if (part.type === 'finish') {
      finishReason = part.reason;
    }
  }

  function buildReplyDetails(): ChatReplyDetails {
    const details: ChatReplyDetails = {
      finishReason: finishReason ?? 'other',
      model: servedModel ?? fallbackModel,
    };

    if (firstTextAt !== undefined) {
      details.thinkingMs = firstTextAt - askedForFirstPartAt;
    }

    if (reportedUsage) {
      details.usage = reportedUsage;
    }

    return details;
  }

  function encodeEvent(event: ChatStreamEvent) {
    return encoder.encode(encodeChatEvent(event));
  }

  return new ReadableStream<Uint8Array>({
    async pull(streamController) {
      if (!sentFirstHeartbeat) {
        sentFirstHeartbeat = true;
        streamController.enqueue(heartbeat);

        return;
      }

      try {
        while (true) {
          if (nextPart === undefined) {
            nextPart = askModelForNextPart();
          }

          const result = await waitAtMost(nextPart, heartbeatMs);

          if (finished) {
            return;
          }

          if (result === TIMED_OUT) {
            streamController.enqueue(heartbeat);

            return;
          }

          nextPart = undefined;

          if (result.done) {
            const details = buildReplyDetails();

            streamController.enqueue(encodeEvent({ type: 'done', ...details }));
            streamController.close();
            finish(200, details);

            return;
          }

          const part = result.value;

          if (part.type !== 'text') {
            rememberReplyDetail(part);

            continue;
          }

          if (part.text === '') {
            continue;
          }

          if (firstTextAt === undefined) {
            firstTextAt = now();
          }

          sentText = true;
          streamController.enqueue(encodeEvent({ type: 'delta', text: part.text }));

          return;
        }
      } catch (error) {
        if (finished) {
          return;
        }

        if (error instanceof ChatQuotaExceededError) {
          streamController.enqueue(encodeEvent(quotaExceededEvent(error)));
        } else {
          streamController.enqueue(encodeEvent({ type: 'error', error: 'UPSTREAM_ERROR' }));
        }

        streamController.close();

        if (sentText) {
          finish(200);
        } else if (error instanceof ChatQuotaExceededError) {
          finish(429);
        } else {
          finish(502);
        }
      }
    },
    cancel() {
      onCancel();
      finish(200);
    },
  });
}
