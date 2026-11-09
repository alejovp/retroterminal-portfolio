import { createApp } from './app';
import { loadEnv } from './env';
import { createOpenAIProvider } from './chat/openai';
import { createRateLimiter } from './chat/rate-limit';
import { createServerOptions } from './server-options';

let env: Awaited<ReturnType<typeof loadEnv>>;
try {
  env = await loadEnv(process.env);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid configuration');
  process.exit(1);
}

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
  log: (entry) => console.log(JSON.stringify(entry)),
});

export default createServerOptions(env.port, app.fetch);
