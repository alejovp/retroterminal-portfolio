import type { ChatMessageInput } from '@portfolio/shared';
import type { ChatFinishReason, ChatReplyUsage } from '@portfolio/shared/chat-stream';

export type ChatStreamPart =
  | { type: 'text'; text: string }
  | { type: 'model'; model: string }
  | { type: 'usage'; usage: ChatReplyUsage }
  | { type: 'finish'; reason: ChatFinishReason };

export interface ChatProvider {
  stream(
    input: { system: string; messages: ChatMessageInput[] },
    signal: AbortSignal,
  ): AsyncIterable<ChatStreamPart>;
}

export class ChatQuotaExceededError extends Error {
  readonly resetsAt: number | undefined;

  constructor(resetsAt: number | undefined) {
    super('QUOTA_EXCEEDED');
    this.name = 'ChatQuotaExceededError';
    this.resetsAt = resetsAt;
  }
}
