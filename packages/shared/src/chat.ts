import { z } from 'zod';

export const MAX_TURNS = 10;
export const MAX_MESSAGES = 20;
export const MAX_USER_CHARS = 500;
export const MAX_ASSISTANT_CHARS = 2000;

export const chatMessageSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('user'),
    content: z.string().trim().min(1).max(MAX_USER_CHARS),
  }),
  z.object({
    role: z.literal('assistant'),
    content: z.string().max(MAX_ASSISTANT_CHARS),
  }),
]);

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;

export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((messages) => messages.at(-1)?.role === 'user', {
      message: 'The last message must be from the user',
    }),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export type ChatErrorCode = 'INVALID_INPUT' | 'RATE_LIMITED' | 'UPSTREAM_ERROR';

export type ChatErrorBody = { error: ChatErrorCode };
