import { z } from 'zod';

export const STATS_ACTIVITY_DAYS = 14;

export const ciStatusSchema = z.enum(['passing', 'failing', 'unknown']);

export type CiStatus = z.infer<typeof ciStatusSchema>;

export const statsDaySchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  questions: z.number().int().min(0),
  averageThinkingMs: z.number().min(0).nullable(),
  outputTokens: z.number().int().min(0),
});

export type StatsDay = z.infer<typeof statsDaySchema>;

export const chatStatsSchema = z.object({
  questionsAnswered: z.number().int().min(0),
  averageThinkingMs: z.number().nullable(),
  tokensServed: z.number().int().min(0),
  lastQuestionAt: z.iso.datetime().nullable(),
  days: z.array(statsDaySchema).length(STATS_ACTIVITY_DAYS),
});

export type ChatStats = z.infer<typeof chatStatsSchema>;

export const codeStatsSchema = z.object({
  commits: z.number().int().min(0),
  lastCommitAt: z.iso.datetime().nullable(),
  ciStatus: ciStatusSchema,
});

export type CodeStats = z.infer<typeof codeStatsSchema>;

export const statsResponseSchema = z.object({
  chat: chatStatsSchema,
  code: codeStatsSchema.nullable(),
});

export type StatsResponse = z.infer<typeof statsResponseSchema>;
