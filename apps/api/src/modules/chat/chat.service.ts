import type { ChatMessageInput } from '@portfolio/shared';
import type { ChatProvider, ChatStreamPart } from './chat-provider';
import { buildSystemPrompt } from './system-prompt';

export type ChatService = {
  startReply(messages: ChatMessageInput[], signal: AbortSignal): AsyncIterator<ChatStreamPart>;
};

export type ChatServiceDeps = {
  provider: ChatProvider;
  knowledge: string;
};

export function createChatService({ provider, knowledge }: ChatServiceDeps): ChatService {
  const systemPrompt = buildSystemPrompt(knowledge);

  return {
    startReply(messages, signal) {
      const reply = provider.stream({ system: systemPrompt, messages }, signal);

      return reply[Symbol.asyncIterator]();
    },
  };
}
