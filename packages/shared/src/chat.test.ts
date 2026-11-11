import { test, expect } from 'bun:test';
import { chatRequestSchema } from './chat';

const user = (content: string) => ({ role: 'user' as const, content });
const assistant = (content: string) => ({ role: 'assistant' as const, content });
const ok = (messages: unknown[]) => chatRequestSchema.safeParse({ messages }).success;

test('accepts 20 alternating messages ending with user', () => {
  const msgs = Array.from({ length: 20 }, (_, i) => (i % 2 ? user('q') : assistant('a')));
  expect(ok(msgs)).toBe(true);
});
test('rejects 21 messages', () =>
  expect(ok(Array.from({ length: 21 }, () => user('q')))).toBe(false));
test('rejects an empty list', () => expect(ok([])).toBe(false));
test('rejects a whitespace-only user message', () => expect(ok([user('   ')])).toBe(false));
test('accepts a 500-char user message', () => expect(ok([user('x'.repeat(500))])).toBe(true));
test('rejects a 501-char user message', () => expect(ok([user('x'.repeat(501))])).toBe(false));
test('rejects when the last message is from assistant', () =>
  expect(ok([user('q'), assistant('a')])).toBe(false));
test('rejects an assistant message over 2000 chars', () =>
  expect(ok([assistant('x'.repeat(2001)), user('q')])).toBe(false));
test('rejects an unknown role', () => expect(ok([{ role: 'system', content: 'x' }])).toBe(false));
