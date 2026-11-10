import { z } from 'zod';

export type ApiEnv = {
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  knowledge: string;
  allowedOrigins: string[];
  port: number;
  llmMaxTokens: number;
  llmReasoningEffort?: ReasoningEffort;
  databaseUrl: string;
  adminSetupToken?: string;
  webauthnRpId: string;
  webauthnOrigin: string;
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
  LLM_MAX_TOKENS: z.coerce.number().int().min(1).max(32000).default(1500),
  LLM_REASONING_EFFORT: z.enum(reasoningEfforts).optional(),
  DATABASE_URL: z.string().min(1),
  ADMIN_SETUP_TOKEN: z.string().min(32).optional(),
  WEBAUTHN_RP_ID: z.string().min(1),
  WEBAUTHN_ORIGIN: z.url(),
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
    ADMIN_SETUP_TOKEN: source.ADMIN_SETUP_TOKEN || undefined,
    WEBAUTHN_RP_ID: source.WEBAUTHN_RP_ID,
    WEBAUTHN_ORIGIN: source.WEBAUTHN_ORIGIN,
  });

  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
  }

  const env = parsed.data;

  const originHost = new URL(env.WEBAUTHN_ORIGIN);
  if (!env.ALLOWED_ORIGINS.includes(originHost.origin)) {
    throw new Error('WEBAUTHN_ORIGIN must be one of ALLOWED_ORIGINS');
  }
  if (
    originHost.hostname !== env.WEBAUTHN_RP_ID &&
    !originHost.hostname.endsWith(`.${env.WEBAUTHN_RP_ID}`)
  ) {
    throw new Error('WEBAUTHN_RP_ID must be the WEBAUTHN_ORIGIN hostname or a parent domain of it');
  }

  let knowledge: string;
  try {
    knowledge = await Bun.file(env.CHAT_KNOWLEDGE_PATH).text();
  } catch {
    throw new Error('CHAT_KNOWLEDGE_PATH does not point to a readable file');
  }

  return {
    llmBaseUrl: env.LLM_BASE_URL,
    llmApiKey: env.LLM_API_KEY,
    llmModel: env.LLM_MODEL,
    knowledge,
    allowedOrigins: env.ALLOWED_ORIGINS,
    port: env.PORT,
    llmMaxTokens: env.LLM_MAX_TOKENS,
    ...(env.LLM_REASONING_EFFORT ? { llmReasoningEffort: env.LLM_REASONING_EFFORT } : {}),
    databaseUrl: env.DATABASE_URL,
    ...(env.ADMIN_SETUP_TOKEN ? { adminSetupToken: env.ADMIN_SETUP_TOKEN } : {}),
    webauthnRpId: env.WEBAUTHN_RP_ID,
    webauthnOrigin: env.WEBAUTHN_ORIGIN,
  };
}
