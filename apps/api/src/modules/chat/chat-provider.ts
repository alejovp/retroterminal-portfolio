import type { ChatMessageInput } from '@portfolio/shared';

export type ChatUsage = { inputTokens: number; outputTokens: number };

export interface ChatProvider {
  stream(
    input: {
      system: string;
      messages: ChatMessageInput[];
      onUsage?: (usage: ChatUsage) => void;
    },
    signal: AbortSignal,
  ): AsyncIterable<string>;
}
