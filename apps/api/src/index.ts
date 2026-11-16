import { createApp, type AppDeps } from './app';
import { loadEnv } from './config/env';
import {
  createOpenAIProvider,
  type OpenAIProviderOptions,
} from './modules/chat/openai-chat-provider';
import { createRateLimiter } from './shared/rate-limit/rate-limiter';
import { createServerOptions } from './config/server-options';
import { AUTH_RATE_WINDOWS } from './modules/auth/auth-rate-limit';
import { connectDb } from './db/client';
import { createContentRepository } from './modules/content/content.repository';
import { createSessionRepository, credentialFingerprint } from './modules/auth/session.repository';
import { createChatEventsRepository } from './modules/stats/chat-events.repository';
import { createGithubProvider, type GithubProviderOptions } from './modules/stats/github-provider';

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

const providerOptions: OpenAIProviderOptions = {
  baseURL: env.llmBaseUrl,
  apiKey: env.llmApiKey,
  model: env.llmModel,
  reasoningEffort: env.llmReasoningEffort,
};

if (env.llmMaxTokens) {
  providerOptions.maxTokens = env.llmMaxTokens;
}

const githubOptions: GithubProviderOptions = { repository: env.githubRepository };

if (env.githubToken) {
  githubOptions.token = env.githubToken;
}

const appDeps: AppDeps = {
  provider: createOpenAIProvider(providerOptions),
  knowledge: env.knowledge,
  chatModelName: env.llmModel,
  allowedOrigins: env.allowedOrigins,
  limiter: createRateLimiter(),
  content: createContentRepository(db),
  sessions: createSessionRepository(db, {
    credentialFingerprint: env.adminPasswordHash
      ? credentialFingerprint(env.adminPasswordHash)
      : undefined,
  }),
  chatEvents: createChatEventsRepository(db),
  github: createGithubProvider(githubOptions),
  authLimiter: createRateLimiter({ windows: AUTH_RATE_WINDOWS }),
  siteOrigin: env.siteOrigin,
  log: (entry) => console.log(JSON.stringify(entry)),
};

if (env.adminPasswordHash) {
  appDeps.adminPasswordHash = env.adminPasswordHash;
}

const app = createApp(appDeps);

export default createServerOptions(env.port, app.fetch);
