import { STREAM_HEARTBEAT } from '@portfolio/shared/limits';

export const CHAT_HEARTBEAT_MS = 10_000;

export type ChatStreamOutcome = { status: 200 | 502; sentText: boolean };

export type ChatResponseStreamOptions = {
  reply: AsyncIterator<string>;
  heartbeatMs: number;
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

function ignoreFailureUntilAwaited() {
  return undefined;
}

export function createChatResponseStream({
  reply,
  heartbeatMs,
  onFinish,
  onCancel,
}: ChatResponseStreamOptions): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const heartbeat = encoder.encode(STREAM_HEARTBEAT);

  function askModelForNextChunk() {
    const request = reply.next();

    request.catch(ignoreFailureUntilAwaited);

    return request;
  }

  let nextChunk: Promise<IteratorResult<string>> | undefined = askModelForNextChunk();
  let sentFirstHeartbeat = false;
  let finished = false;
  let sentText = false;

  function finish(status: 200 | 502) {
    if (finished) {
      return;
    }

    finished = true;
    onFinish({ status, sentText });
  }

  return new ReadableStream<Uint8Array>({
    async pull(streamController) {
      if (!sentFirstHeartbeat) {
        sentFirstHeartbeat = true;
        streamController.enqueue(heartbeat);

        return;
      }

      try {
        if (nextChunk === undefined) {
          nextChunk = askModelForNextChunk();
        }

        const result = await waitAtMost(nextChunk, heartbeatMs);

        if (result === TIMED_OUT) {
          streamController.enqueue(heartbeat);

          return;
        }

        nextChunk = undefined;

        if (result.done) {
          streamController.close();
          finish(200);
        } else {
          if (result.value) {
            sentText = true;
          }

          streamController.enqueue(encoder.encode(result.value));
        }
      } catch {
        streamController.error(new Error('UPSTREAM_ERROR'));

        if (sentText) {
          finish(200);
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
