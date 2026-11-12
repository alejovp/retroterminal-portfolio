import type { ChatMessage } from '../types';

export const GREETING =
  'SYSTEM_99 ONLINE. ASK ME ABOUT ALEJANDRO: EXPERIENCE, SKILLS, PROJECTS OR AVAILABILITY.';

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
};

export function createChatStore(
  initial: ChatMessage[] = [{ role: 'model', text: GREETING, timestamp: new Date() }],
): ChatStore {
  let messages = initial;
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
  };
}
