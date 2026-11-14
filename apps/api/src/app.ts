import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { RateLimiter } from './shared/rate-limit/rate-limiter';
import type { ChatProvider } from './modules/chat/chat-provider';
import type { SessionRepository } from './modules/auth/session.repository';
import { createAuthService, type AuthServiceDeps } from './modules/auth/auth.service';
import { createAuthRoutes } from './modules/auth/auth.routes';
import { createRequestLogger, type RequestLog } from './shared/logging/request-log';
import { limitBodySize } from './shared/http/body-limit';
import { requireJson } from './shared/http/require-json';
import { requireSameOrigin } from './shared/http/same-origin';
import type { ContentRepository } from './modules/content/content.repository';
import { createContentService } from './modules/content/content.service';
import { createContentRoutes, type ContentRoutesOptions } from './modules/content/content.routes';
import { createContentAdminRoutes } from './modules/content/content-admin.routes';
import { createChatService } from './modules/chat/chat.service';
import { createChatRoutes } from './modules/chat/chat.routes';
import { CHAT_HEARTBEAT_MS } from './modules/chat/chat-response-stream';
import { handleError } from './shared/http/error-handler';

export type { LogEntry } from './shared/logging/request-log';

export type AppDeps = {
  provider: ChatProvider;
  knowledge: string;
  chatModelName: string;
  allowedOrigins: string[];
  limiter: RateLimiter;
  content: ContentRepository;
  sessions: SessionRepository;
  authLimiter: RateLimiter;
  adminPasswordHash?: string;
  siteOrigin: string;
  log?: RequestLog;
  now?: () => number;
  chatHeartbeatMs?: number;
};

export function createApp(deps: AppDeps) {
  const { allowedOrigins, log, now = Date.now } = deps;
  const authServiceDeps: AuthServiceDeps = { sessions: deps.sessions };

  if (deps.adminPasswordHash) {
    authServiceDeps.adminPasswordHash = deps.adminPasswordHash;
  }

  const authService = createAuthService(authServiceDeps);

  const contentService = createContentService(deps.content);

  const chatService = createChatService({ provider: deps.provider, knowledge: deps.knowledge });

  const contentRoutesOptions: ContentRoutesOptions = { now };

  if (log) {
    contentRoutesOptions.log = log;
  }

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
    .route('/api', createContentRoutes(contentService, contentRoutesOptions))
    .use(
      '/api/admin/*',
      createRequestLogger(log, now),
      requireSameOrigin(allowedOrigins),
      limitBodySize,
      requireJson,
    )
    .route(
      '/api/admin',
      createAuthRoutes({
        authService,
        authLimiter: deps.authLimiter,
        siteOrigin: deps.siteOrigin,
      }),
    )
    .route(
      '/api/admin',
      createContentAdminRoutes({
        contentService,
        authService,
        siteOrigin: deps.siteOrigin,
      }),
    )
    .route(
      '/api',
      createChatRoutes({
        chatService,
        limiter: deps.limiter,
        log,
        now,
        heartbeatMs: deps.chatHeartbeatMs ?? CHAT_HEARTBEAT_MS,
        chatModelName: deps.chatModelName,
      }),
    )
    .onError(handleError);
}

export type AppType = ReturnType<typeof createApp>;
