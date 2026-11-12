import { describe, expect, test } from 'bun:test';
import type { ChatMessage } from '../types';
import {
  GREETING,
  appendChunk,
  appendPlaceholder,
  appendUser,
  createChatStore,
  dropEmptyPlaceholder,
  finishWithError,
} from './chat-session';

const at = new Date(0);
const user = (text: string): ChatMessage => ({ role: 'user', text, timestamp: at });
const model = (text: string): ChatMessage => ({ role: 'model', text, timestamp: at });

describe('chat message functions', () => {
  test('appendChunk extends the last model reply', () => {
    const messages = appendChunk([user('hi'), model('Hel')], 'lo');
    expect(messages.at(-1)!.text).toBe('Hello');
  });

  test('appendChunk never writes into a user message', () => {
    const messages = [model('greeting'), user('hi')];
    expect(appendChunk(messages, 'x')).toEqual(messages);
  });

  test('finishWithError replaces an empty placeholder', () => {
    const messages = finishWithError(
      [user('hi'), model('')],
      'ERR: CONNECTION_LOST. PLEASE RETRY.',
      at,
    );
    expect(messages).toHaveLength(2);
    expect(messages.at(-1)).toMatchObject({
      text: 'ERR: CONNECTION_LOST. PLEASE RETRY.',
      isError: true,
    });
  });

  test('finishWithError keeps partial text and appends the error', () => {
    const messages = finishWithError([user('hi'), model('Hel')], 'ERR: CONNECTION_LOST.', at);
    expect(messages.map((m) => m.text)).toEqual(['hi', 'Hel', 'ERR: CONNECTION_LOST.']);
  });

  test('dropEmptyPlaceholder removes only an empty trailing reply', () => {
    expect(dropEmptyPlaceholder([user('hi'), model('')])).toEqual([user('hi')]);
    expect(dropEmptyPlaceholder([user('hi'), model('Hel')])).toEqual([user('hi'), model('Hel')]);
  });

  test('appendUser and appendPlaceholder add messages in order', () => {
    const messages = appendPlaceholder(appendUser([], 'hi', at), at);
    expect(messages).toEqual([user('hi'), model('')]);
  });
});

describe('chat store', () => {
  test('a new store starts with only the greeting', () => {
    const store = createChatStore();
    expect(store.get()).toHaveLength(1);
    expect(store.get()[0]!.text).toBe(GREETING);
  });

  test('messages survive a consumer leaving and returning', () => {
    const store = createChatStore();
    const unsubscribe = store.subscribe(() => {});
    store.set((m) => appendUser(m, 'hi', at));
    unsubscribe();
    store.subscribe(() => {});
    expect(store.get().at(-1)!.text).toBe('hi');
  });

  test('chunks received before an abort stay in the conversation', () => {
    const store = createChatStore();
    store.set((m) => appendPlaceholder(appendUser(m, 'hi', at), at));
    store.set((m) => appendChunk(m, 'Hel'));
    store.set((m) => appendChunk(m, 'lo'));
    store.set(dropEmptyPlaceholder);
    expect(store.get().at(-1)!.text).toBe('Hello');
  });

  test('set notifies subscribers', () => {
    const store = createChatStore();
    let calls = 0;
    store.subscribe(() => {
      calls += 1;
    });
    store.set((m) => appendUser(m, 'hi', at));
    expect(calls).toBe(1);
  });
});
