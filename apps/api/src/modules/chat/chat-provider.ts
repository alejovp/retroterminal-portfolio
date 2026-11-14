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
