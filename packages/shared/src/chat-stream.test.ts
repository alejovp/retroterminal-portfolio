import { test, expect } from 'bun:test';
import { encodeChatEvent, createChatEventParser, type ChatStreamEvent } from './chat-stream';

const fullDone: ChatStreamEvent = {
  type: 'done',
  finishReason: 'stop',
  model: 'provider/model',
  thinkingMs: 1200,
  usage: { inputTokens: 100, outputTokens: 40, reasoningTokens: 10, cachedInputTokens: 60 },
};
const minimalDone: ChatStreamEvent = {
  type: 'done',
  finishReason: 'length',
  model: 'provider/model',
};
const delta: ChatStreamEvent = { type: 'delta', text: 'Hello\nworld' };
const failure: ChatStreamEvent = { type: 'error', error: 'UPSTREAM_ERROR' };
const quotaWithReset: ChatStreamEvent = {
  type: 'error',
  error: 'QUOTA_EXCEEDED',
  resetsAt: 1795910400000,
};
const quotaWithoutReset: ChatStreamEvent = { type: 'error', error: 'QUOTA_EXCEEDED' };

test('encodes and parses every event', () => {
  for (const event of [delta, fullDone, minimalDone, failure, quotaWithReset, quotaWithoutReset]) {
    const parser = createChatEventParser();

    expect(parser.push(encodeChatEvent(event))).toEqual([event]);
  }
});

test('parses an event split across pushes', () => {
  const parser = createChatEventParser();
  const encoded = encodeChatEvent(delta);
  const first = encoded.slice(0, 5);
  const second = encoded.slice(5, 20);
  const third = encoded.slice(20);

  expect(parser.push(first)).toEqual([]);
  expect(parser.push(second)).toEqual([]);
  expect(parser.push(third)).toEqual([delta]);
});

test('accepts CRLF line endings', () => {
  const parser = createChatEventParser();
  const encoded = encodeChatEvent(fullDone).replace(/\n/g, '\r\n');

  expect(parser.push(encoded)).toEqual([fullDone]);
});

test('skips comments, unknown events, invalid JSON and missing fields', () => {
  const parser = createChatEventParser();
  const input = [
    ': ping\n\n',
    'event: other\ndata: {"text":"x"}\n\n',
    'event: delta\ndata: {nope\n\n',
    'event: delta\ndata: {}\n\n',
    'event: done\ndata: {"finishReason":"stop"}\n\n',
  ].join('');

  expect(parser.push(input)).toEqual([]);
});

test('end flushes a final event without a trailing blank line', () => {
  const parser = createChatEventParser();

  expect(parser.push('event: delta\ndata: {"text":"tail"}\n')).toEqual([]);
  expect(parser.end()).toEqual([{ type: 'delta', text: 'tail' }]);
});

test('drops a quota reset time that is not a number', () => {
  const parser = createChatEventParser();

  expect(
    parser.push('event: error\ndata: {"error":"QUOTA_EXCEEDED","resetsAt":"soon"}\n\n'),
  ).toEqual([{ type: 'error', error: 'QUOTA_EXCEEDED' }]);
});
