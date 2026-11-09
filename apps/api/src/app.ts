import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { stream } from 'hono/streaming';
import { validator } from 'hono/validator';
import { getConnInfo } from 'hono/bun';
import { chatRequestSchema, type ChatErrorBody } from '@portfolio/shared';
import { buildSystemPrompt } from './chat/prompt';
import type { RateLimiter } from './chat/rate-limit';
import type { ChatProvider, ChatUsage } from './chat/provider';

export type LogEntry = {
  route: '/api/chat';
  status: number;
  latencyMs: number;
  usage?: ChatUsage;
};

export type AppDeps = {
  provider: ChatProvider;
  knowledge: string;
  allowedOrigins: string[];
  limiter: RateLimiter;
  log?: (e: LogEntry) => void;
  now?: () => number;
};

export function createApp(deps: AppDeps) {
  const { provider, allowedOrigins, limiter, log, now = Date.now } = deps;
  const system = buildSystemPrompt(deps.knowledge);

  const invalid: ChatErrorBody = { error: 'INVALID_INPUT' };
  const rateLimited: ChatErrorBody = { error: 'RATE_LIMITED' };
  const upstream: ChatErrorBody = { error: 'UPSTREAM_ERROR' };

  const record = (started: number, status: number, usage?: ChatUsage) =>
    log?.({
      route: '/api/chat',
      status,
      latencyMs: now() - started,
      ...(usage ? { usage } : {}),
    });

  return new Hono()
    .use(
      '/api/*',
      cors({
        origin: allowedOrigins,
        allowMethods: ['GET', 'POST'],
        allowHeaders: ['Content-Type'],
      }),
    )
    .get('/api/health', (c) => c.json({ ok: true }))
    .post(
      '/api/chat',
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
        let ip = 'unknown';
        const forwarded = c.req.header('x-forwarded-for');
        if (forwarded) {
          ip = forwarded.split(',').pop()!.trim() || ip;
        } else {
          try {
            ip = getConnInfo(c).remote.address ?? ip;
          } catch {}
        }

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
        if (clientSignal.aborted) controller.abort();
        else clientSignal.addEventListener('abort', () => controller.abort(), { once: true });
        const iterator = provider
          .stream({ system, messages, onUsage: (u) => (usage = u) }, controller.signal)
          [Symbol.asyncIterator]();
        let first: IteratorResult<string>;
        try {
          first = await iterator.next();
        } catch {
          record(started, 502);
          return c.json(upstream, 502);
        }
        c.header('Content-Type', 'text/plain; charset=utf-8');
        return stream(c, async (s) => {
          s.onAbort(() => controller.abort());
          try {
            if (!first.done) await s.write(first.value);
            for (let r = await iterator.next(); !r.done; r = await iterator.next()) {
              await s.write(r.value);
            }
          } catch {}
          record(started, 200, usage);
        });
      },
    );
}

export type AppType = ReturnType<typeof createApp>;
