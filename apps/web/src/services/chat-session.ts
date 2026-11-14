import type { ChatReplyDetails } from '@portfolio/shared/chat-stream';
import type { ChatMessage } from '../types';
import { sliceWholeCharacters } from './typewriter';

export const GREETING =
  'HELLO, VISITOR. WELCOME TO THE TERMINAL. I AM SYSTEM_99, AND I KNOW ALL ABOUT ALEJANDRO. ASK ME ABOUT HIS EXPERIENCE, SKILLS, PROJECTS OR AVAILABILITY.';

type Update = (messages: ChatMessage[]) => ChatMessage[];

export function appendUser(messages: ChatMessage[], text: string, now: Date): ChatMessage[] {
  return [...messages, { role: 'user', text, timestamp: now }];
}

export function appendPlaceholder(messages: ChatMessage[], now: Date): ChatMessage[] {
  return [...messages, { role: 'model', text: '', timestamp: now }];
}

export function appendChunk(messages: ChatMessage[], chunk: string): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== 'model') {
    return messages;
  }
  return [...messages.slice(0, -1), { ...last, text: last.text + chunk }];
}

export function setReplyDetails(messages: ChatMessage[], details: ChatReplyDetails): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== 'model') {
    return messages;
  }

  return [...messages.slice(0, -1), { ...last, details }];
}

export function markStopped(messages: ChatMessage[]): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== 'model') {
    return messages;
  }

  return [...messages.slice(0, -1), { ...last, stopped: true }];
}

export function stopAtShownLength(messages: ChatMessage[], shownLength: number): ChatMessage[] {
  const last = messages.at(-1);
  if (!last || last.role !== 'model') {
    return messages;
  }

  const cutMessages = [
    ...messages.slice(0, -1),
    { ...last, text: sliceWholeCharacters(last.text, shownLength) },
  ];

  return markStopped(cutMessages);
}

export function conversationTokens(messages: ChatMessage[]): number | undefined {
  let total = 0;
  let hasUsage = false;

  for (const message of messages) {
    const usage = message.details?.usage;
    if (usage) {
      total += usage.inputTokens + usage.outputTokens;
      hasUsage = true;
    }
  }

  return hasUsage ? total : undefined;
}

export function dropEmptyPlaceholder(messages: ChatMessage[]): ChatMessage[] {
  const last = messages.at(-1);
  return last && last.role === 'model' && last.text === '' ? messages.slice(0, -1) : messages;
}

export function finishWithError(messages: ChatMessage[], line: string, now: Date): ChatMessage[] {
  return [
    ...dropEmptyPlaceholder(messages),
    { role: 'model', text: line, timestamp: now, isError: true },
  ];
}

export type ChatStore = {
  get(): ChatMessage[];
  set(update: Update): void;
  subscribe(listener: () => void): () => void;
  isGreetingShown(): boolean;
  markGreetingShown(): void;
};

export function createChatStore(
  initial: ChatMessage[] = [{ role: 'model', text: GREETING, timestamp: new Date() }],
): ChatStore {
  let messages = initial;
  let greetingShown = false;
  const listeners = new Set<() => void>();
  return {
    get: () => messages,
    set(update) {
      messages = update(messages);
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isGreetingShown: () => greetingShown,
    markGreetingShown() {
      greetingShown = true;
    },
  };
}
