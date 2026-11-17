import { z } from 'zod';

export type ApiEnv = {
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  knowledge: string;
  allowedOrigins: string[];
  port: number;
  llmMaxTokens?: number;
  llmReasoningEffort?: ReasoningEffort;
  databaseUrl: string;
  adminPasswordHash?: string;
  siteOrigin: string;
  githubRepository: string;
  githubToken?: string;
};

export const reasoningEfforts = ['none', 'minimal', 'low', 'medium', 'high'] as const;
export type ReasoningEffort = (typeof reasoningEfforts)[number];

const envSchema = z.object({
  LLM_BASE_URL: z.url().default('https://openrouter.ai/api/v1'),
  LLM_API_KEY: z.string().min(1),
  LLM_MODEL: z.string().min(1),
  CHAT_KNOWLEDGE_PATH: z.string().min(1),
  ALLOWED_ORIGINS: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string()).min(1)),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  LLM_MAX_TOKENS: z.coerce.number().int().min(1).max(32000).optional(),
  LLM_REASONING_EFFORT: z.enum(reasoningEfforts).optional(),
  DATABASE_URL: z.string().min(1),
  ADMIN_PASSWORD_HASH: z.string().startsWith('$argon2id$').optional(),
  SITE_ORIGIN: z.url(),
  GITHUB_REPOSITORY: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/)
    .default('alejovp/retroterminal-portfolio'),
  GITHUB_TOKEN: z.string().min(1).optional(),
});

export async function loadEnv(source: Record<string, string | undefined>): Promise<ApiEnv> {
  const parsed = envSchema.safeParse({
    LLM_BASE_URL: source.LLM_BASE_URL || undefined,
    LLM_API_KEY: source.LLM_API_KEY,
    LLM_MODEL: source.LLM_MODEL,
    CHAT_KNOWLEDGE_PATH: source.CHAT_KNOWLEDGE_PATH,
    ALLOWED_ORIGINS: source.ALLOWED_ORIGINS,
    PORT: source.PORT || undefined,
    LLM_MAX_TOKENS: source.LLM_MAX_TOKENS || undefined,
    LLM_REASONING_EFFORT: source.LLM_REASONING_EFFORT || undefined,
    DATABASE_URL: source.DATABASE_URL,
    ADMIN_PASSWORD_HASH: source.ADMIN_PASSWORD_HASH || undefined,
    SITE_ORIGIN: source.SITE_ORIGIN,
    GITHUB_REPOSITORY: source.GITHUB_REPOSITORY || undefined,
    GITHUB_TOKEN: source.GITHUB_TOKEN || undefined,
  });

  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
  }

  const env = parsed.data;

  const siteOrigin = new URL(env.SITE_ORIGIN).origin;

  if (!env.ALLOWED_ORIGINS.includes(siteOrigin)) {
    throw new Error('SITE_ORIGIN must be one of ALLOWED_ORIGINS');
  }

  if (env.ADMIN_PASSWORD_HASH) {
    try {
      await Bun.password.verify('startup-check', env.ADMIN_PASSWORD_HASH);
    } catch {
      throw new Error('ADMIN_PASSWORD_HASH is not a valid argon2id hash');
    }
  }

  let knowledge: string;

  try {
    knowledge = await Bun.file(env.CHAT_KNOWLEDGE_PATH).text();
  } catch {
    throw new Error('CHAT_KNOWLEDGE_PATH does not point to a readable file');
  }

  const result: ApiEnv = {
    llmBaseUrl: env.LLM_BASE_URL,
    llmApiKey: env.LLM_API_KEY,
    llmModel: env.LLM_MODEL,
    knowledge,
    allowedOrigins: env.ALLOWED_ORIGINS,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    siteOrigin,
    githubRepository: env.GITHUB_REPOSITORY,
  };

  if (env.LLM_MAX_TOKENS) {
    result.llmMaxTokens = env.LLM_MAX_TOKENS;
  }

  if (env.LLM_REASONING_EFFORT) {
    result.llmReasoningEffort = env.LLM_REASONING_EFFORT;
  }

  if (env.ADMIN_PASSWORD_HASH) {
    result.adminPasswordHash = env.ADMIN_PASSWORD_HASH;
  }

  if (env.GITHUB_TOKEN) {
    result.githubToken = env.GITHUB_TOKEN;
  }

  return result;
}
