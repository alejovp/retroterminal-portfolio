import { expect, test } from 'bun:test';
import type { ChatProvider } from './chat-provider';
import { createChatService } from './chat.service';

type ProviderInput = Parameters<ChatProvider['stream']>[0];

test('startReply passes the system prompt with the knowledge and the messages to the provider', async () => {
  const inputs: ProviderInput[] = [];
  const provider: ChatProvider = {
    async *stream(input) {
      inputs.push(input);
      yield { type: 'text', text: 'Hello' };
    },
  };
  const chatService = createChatService({ provider, knowledge: 'SECRET_KNOWLEDGE' });
  const messages = [{ role: 'user' as const, content: 'SECRET_QUESTION' }];

  const reply = chatService.startReply(messages, new AbortController().signal);
  const first = await reply.next();

  expect(first.value).toEqual({ type: 'text', text: 'Hello' });
  expect(inputs.length).toBe(1);
  expect(inputs[0]!.system).toContain('SECRET_KNOWLEDGE');
  expect(inputs[0]!.messages).toEqual(messages);
});
