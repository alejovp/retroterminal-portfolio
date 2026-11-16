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
  conversationTokens,
  markStopped,
  setReplyDetails,
  stopAtShownLength,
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

describe('reply details', () => {
  const details = { finishReason: 'stop' as const, model: 'm' };

  test('setReplyDetails sets details on the last model message only', () => {
    const messages = setReplyDetails([model('greeting'), user('hi'), model('Hello')], details);
    expect(messages[0]!.details).toBeUndefined();
    expect(messages[1]!.details).toBeUndefined();
    expect(messages[2]!.details).toEqual(details);
  });

  test('markStopped marks the last model message, also when its text is empty', () => {
    expect(markStopped([user('hi'), model('Hel')]).at(-1)!.stopped).toBe(true);
    expect(markStopped([user('hi'), model('')]).at(-1)!.stopped).toBe(true);
  });

  test('stopAtShownLength cuts the reply and marks it stopped', () => {
    const first = user('hi');
    const messages = stopAtShownLength([first, model('Hello world')], 5);

    expect(messages[0]).toBe(first);
    expect(messages.at(-1)!.text).toBe('Hello');
    expect(messages.at(-1)!.stopped).toBe(true);
  });

  test('stopAtShownLength with nothing shown keeps an empty stopped reply', () => {
    const messages = stopAtShownLength([user('hi'), model('Hello')], 0);

    expect(messages.at(-1)!.text).toBe('');
    expect(messages.at(-1)!.stopped).toBe(true);
  });

  test('stopAtShownLength never splits an emoji', () => {
    const messages = stopAtShownLength([user('hi'), model('Hi 😀 there')], 4);

    expect(messages.at(-1)!.text).toBe('Hi ');
  });

  test('stopAtShownLength ignores a last user message', () => {
    const messages = [model('greeting'), user('hi')];

    expect(stopAtShownLength(messages, 3)).toBe(messages);
  });

  test('the greeting flag starts unset and stays set', () => {
    const store = createChatStore();

    expect(store.isGreetingShown()).toBe(false);
    store.markGreetingShown();
    expect(store.isGreetingShown()).toBe(true);
    store.markGreetingShown();
    expect(store.isGreetingShown()).toBe(true);
  });

  test('conversationTokens sums input and output tokens over replies with usage', () => {
    const first = {
      ...model('a'),
      details: { ...details, usage: { inputTokens: 1834, outputTokens: 412 } },
    };
    const second = {
      ...model('b'),
      details: { ...details, usage: { inputTokens: 100, outputTokens: 20 } },
    };
    expect(conversationTokens([model('g'), user('q'), first, user('q'), second])).toBe(2366);
  });

  test('conversationTokens is undefined when no reply has usage', () => {
    expect(conversationTokens([model('g'), user('q'), { ...model('a'), details }])).toBeUndefined();
  });
});
