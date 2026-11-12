import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { validator } from 'hono/validator';
import { chatRequestSchema, type ChatErrorBody } from '@portfolio/shared';
import { STREAM_HEARTBEAT } from '@portfolio/shared/limits';
import { buildSystemPrompt } from './chat/prompt';
import type { RateLimiter } from './chat/rate-limit';
import type { ChatProvider, ChatUsage } from './chat/provider';
import type { SessionStore } from './auth/sessions';
import type { ContentRepository } from './content/repository';
import { clientIp } from './client-ip';
import { createAdminRoutes } from './routes/admin';
import { createContentRoutes } from './routes/content';
import { classifyError, type ErrorTag } from './errors';
import type { LogEntry } from './request-log';

export type { LogEntry } from './request-log';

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

function raceTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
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
        let pending: Promise<IteratorResult<string>> | undefined = iterator.next();
        pending.catch(() => undefined);
        let greeted = false;
        let logged = false;
        let sentText = false;
        const finish = (status = 200) => {
          if (logged) {
            return;
          }
          logged = true;
          record(started, status, usage, status === 200 && !sentText);
        };
        const readable = new ReadableStream<Uint8Array>({
          async pull(streamController) {
            if (!greeted) {
              greeted = true;
              streamController.enqueue(heartbeat);
              return;
            }
            try {
              pending ??= iterator.next();
              const result = await raceTimeout(pending, heartbeatMs);
              if (result === undefined) {
                streamController.enqueue(heartbeat);
                return;
              }
              pending = undefined;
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
              finish(sentText ? 200 : 502);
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
