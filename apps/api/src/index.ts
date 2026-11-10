import { createApp } from './app';
import { loadEnv } from './env';
import { createOpenAIProvider } from './chat/openai';
import { createRateLimiter } from './chat/rate-limit';
import { createServerOptions } from './server-options';
import { AUTH_RATE_WINDOWS } from './routes/admin';
import { connectDb } from './db/client';
import { createContentRepository } from './content/repository';
import { createSessionStore } from './auth/sessions';
import { createChallengeStore } from './auth/challenges';
import { createPasskeyService } from './auth/passkeys';

let env: Awaited<ReturnType<typeof loadEnv>>;
try {
  env = await loadEnv(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid configuration');
  process.exit(1);
}

let db: Awaited<ReturnType<typeof connectDb>>;
try {
  db = await connectDb(env.databaseUrl);
} catch {
  console.error('Database connection or migration failed');
  process.exit(1);
}

const webauthnOrigin = new URL(env.webauthnOrigin).origin;

const app = createApp({
  provider: createOpenAIProvider({
    baseURL: env.llmBaseUrl,
    apiKey: env.llmApiKey,
    model: env.llmModel,
    maxTokens: env.llmMaxTokens,
    reasoningEffort: env.llmReasoningEffort,
  }),
  knowledge: env.knowledge,
  allowedOrigins: env.allowedOrigins,
  limiter: createRateLimiter(),
  content: createContentRepository(db),
  sessions: createSessionStore(db),
  passkeys: createPasskeyService({
    db,
    challenges: createChallengeStore(),
    rpId: env.webauthnRpId,
    origin: webauthnOrigin,
  }),
  authLimiter: createRateLimiter({ windows: AUTH_RATE_WINDOWS }),
  ...(env.adminSetupToken ? { adminSetupToken: env.adminSetupToken } : {}),
  webauthnOrigin,
  log: (entry) => console.log(JSON.stringify(entry)),
});

export default createServerOptions(env.port, app.fetch);
