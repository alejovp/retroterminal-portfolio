import type { ChatMessageInput } from '@portfolio/shared';
import type { ChatProvider, ChatUsage } from './chat-provider';
import { buildSystemPrompt } from './system-prompt';

export type ChatService = {
  startReply(
    messages: ChatMessageInput[],
    onUsage: (usage: ChatUsage) => void,
    signal: AbortSignal,
  ): AsyncIterator<string>;
};

export type ChatServiceDeps = {
  provider: ChatProvider;
  knowledge: string;
};

export function createChatService({ provider, knowledge }: ChatServiceDeps): ChatService {
  const systemPrompt = buildSystemPrompt(knowledge);

  return {
    startReply(messages, onUsage, signal) {
      const reply = provider.stream({ system: systemPrompt, messages, onUsage }, signal);

      return reply[Symbol.asyncIterator]();
    },
  };
}
