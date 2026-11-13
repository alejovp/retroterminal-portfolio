import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { validator } from 'hono/validator';
import { chatRequestSchema, type ChatErrorBody } from '@portfolio/shared';
import { STREAM_HEARTBEAT } from '@portfolio/shared/limits';
import { buildSystemPrompt } from './chat/prompt';
import type { RateLimiter } from './shared/rate-limit/rate-limiter';
import type { ChatProvider, ChatUsage } from './chat/provider';
import type { SessionStore } from './auth/sessions';
import type { ContentRepository } from './content/repository';
import { clientIp } from './shared/http/client-ip';
import { createAdminRoutes } from './routes/admin';
import { createContentRoutes } from './routes/content';
import { classifyError, type ErrorTag } from './errors';
import type { LogEntry } from './shared/logging/request-log';

export type { LogEntry } from './shared/logging/request-log';

export type AppDeps = {
  provider: ChatProvider;
  knowledge: string;
  allowedOrigins: string[];
  limiter: RateLimiter;
  content: ContentRepository;
  sessions: SessionStore;
  authLimiter: RateLimiter;
  adminPasswordHash?: string;
  siteOrigin: string;
  log?: (e: LogEntry) => void;
  now?: () => number;
  chatHeartbeatMs?: number;
};

export const CHAT_HEARTBEAT_MS = 10_000;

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

export function createApp(deps: AppDeps) {
  const {
    provider,
    allowedOrigins,
    limiter,
    log,
    now = Date.now,
    chatHeartbeatMs: heartbeatMs = CHAT_HEARTBEAT_MS,
  } = deps;
  const system = buildSystemPrompt(deps.knowledge);

  const invalid: ChatErrorBody = { error: 'INVALID_INPUT' };
  const rateLimited: ChatErrorBody = { error: 'RATE_LIMITED' };

  const record = (
    started: number,
    status: number,
    usage?: ChatUsage,
    empty = false,
    error?: ErrorTag,
  ) =>
    log?.({
      route: '/api/chat',
      status,
      latencyMs: now() - started,
      ...(usage ? { usage } : {}),
      ...(empty ? { empty: true as const } : {}),
      ...(error ? { error } : {}),
    });

  return new Hono()
    .use(
      '/api/*',
      cors({
        origin: allowedOrigins,
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
        credentials: true,
        allowHeaders: ['Content-Type'],
      }),
    )
    .get('/api/health', (c) => c.json({ ok: true }))
    .route('/api', createContentRoutes(deps.content, { ...(log ? { log } : {}), now }))
    .route(
      '/api/admin',
      createAdminRoutes({
        content: deps.content,
        sessions: deps.sessions,
        authLimiter: deps.authLimiter,
        ...(deps.adminPasswordHash ? { adminPasswordHash: deps.adminPasswordHash } : {}),
        siteOrigin: deps.siteOrigin,
        allowedOrigins,
        ...(log ? { log } : {}),
        now,
      }),
    )
    .post(
      '/api/chat',
      bodyLimit({
        maxSize: 64 * 1024,
        onError: (c) => {
          record(now(), 413);
          return c.json(invalid, 413);
        },
      }),
      validator('json', (value, c) => {
        const parsed = chatRequestSchema.safeParse(value);
        if (!parsed.success) {
          record(now(), 400);
          return c.json(invalid, 400);
        }
        return parsed.data;
      }),
      async (c) => {
        const started = now();
        const ip = clientIp(c);

        const verdict = limiter.check(ip);
        if (!verdict.ok) {
          c.header('Retry-After', String(verdict.retryAfterSeconds));
          record(started, 429);
          return c.json(rateLimited, 429);
        }

        const { messages } = c.req.valid('json');
        let usage: ChatUsage | undefined;
        const controller = new AbortController();
        const clientSignal = c.req.raw.signal;
        if (clientSignal.aborted) {
          controller.abort();
        } else {
          clientSignal.addEventListener('abort', () => controller.abort(), { once: true });
        }
        const iterator = provider
          .stream({ system, messages, onUsage: (u) => (usage = u) }, controller.signal)
          [Symbol.asyncIterator]();
        const encoder = new TextEncoder();
        const heartbeat = encoder.encode(STREAM_HEARTBEAT);
        const askModelForNextChunk = () => {
          const request = iterator.next();
          request.catch(ignoreFailureUntilAwaited);
          return request;
        };
        let nextChunk: Promise<IteratorResult<string>> | undefined = askModelForNextChunk();
        let sentFirstHeartbeat = false;
        let logged = false;
        let sentText = false;
        const finish = (status = 200) => {
          if (logged) {
            return;
          }
          logged = true;
          const replyWasEmpty = status === 200 && !sentText;
          record(started, status, usage, replyWasEmpty);
        };
        const readable = new ReadableStream<Uint8Array>({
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
                finish();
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
            controller.abort();
            finish();
          },
        });
        return c.body(readable, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
      },
    )
    .onError((err, c) => {
      if (err instanceof HTTPException) {
        if (err.status === 400 && c.req.path === '/api/chat') {
          record(now(), 400);
          return c.json(invalid, 400);
        }
        if (err.status === 400 && c.req.path.startsWith('/api/admin')) {
          return c.json(invalid, 400);
        }
        return err.getResponse();
      }
      const tag = classifyError(err);
      c.set('errorTag', tag);
      if (c.req.path === '/api/chat') {
        record(now(), 500, undefined, false, tag);
      }
      return c.text('Internal Server Error', 500);
    });
}

export type AppType = ReturnType<typeof createApp>;
