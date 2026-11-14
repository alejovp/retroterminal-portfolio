import { describe, expect, test } from 'bun:test';
import type { ChatMessage } from '../types';
import {
  formatModelName,
  formatThinkingTime,
  formatTokenTotal,
  formatTokens,
  replyDetailLines,
  replyFooterLines,
} from './reply-details-format';

const at = new Date(0);
const model = 'nvidia/nemotron-3.5-lightning:free';
const usage = { inputTokens: 1834, outputTokens: 412 };

describe('formatters', () => {
  test('formatTokens groups thousands', () => {
    expect(formatTokens(1834)).toBe('1,834');
  });

  test('formatTokenTotal shows thousands with up to two decimals', () => {
    expect(formatTokenTotal(412)).toBe('412');
    expect(formatTokenTotal(999)).toBe('999');
    expect(formatTokenTotal(1500)).toBe('1.5 k');
    expect(formatTokenTotal(2246)).toBe('2.25 k');
    expect(formatTokenTotal(13000)).toBe('13 k');
    expect(formatTokenTotal(13440)).toBe('13.44 k');
  });

  test('formatThinkingTime rounds to whole seconds', () => {
    expect(formatThinkingTime(38120)).toBe('38 S');
    expect(formatThinkingTime(400)).toBe('<1 S');
  });

  test('formatModelName drops the vendor and the tag and uppercases', () => {
    expect(formatModelName(model)).toBe('NEMOTRON-3.5-LIGHTNING');
    expect(formatModelName('gpt-4o')).toBe('GPT-4O');
  });
});

describe('replyDetailLines', () => {
  test('shows thinking time, model and every token count', () => {
    const lines = replyDetailLines(
      {
        finishReason: 'stop',
        model,
        thinkingMs: 38120,
        usage: { ...usage, reasoningTokens: 290, cachedInputTokens: 1500 },
      },
      true,
    );
    expect(lines).toEqual([
      'THOUGHT FOR 38 S · NEMOTRON-3.5-LIGHTNING',
      'TOKENS: 1,834 IN (1,500 CACHED) / 412 OUT (290 REASONING)',
    ]);
  });

  test('omits cached and reasoning when zero', () => {
    const lines = replyDetailLines(
      {
        finishReason: 'stop',
        model,
        usage: { ...usage, reasoningTokens: 0, cachedInputTokens: 0 },
      },
      true,
    );
    expect(lines).toEqual(['NEMOTRON-3.5-LIGHTNING', 'TOKENS: 1,834 IN / 412 OUT']);
  });

  test('shows only the model without thinking time or usage', () => {
    expect(replyDetailLines({ finishReason: 'stop', model }, true)).toEqual([
      'NEMOTRON-3.5-LIGHTNING',
    ]);
  });

  test('adds a notice for a truncated reply', () => {
    expect(replyDetailLines({ finishReason: 'length', model }, true)).toContain(
      '[OUTPUT TRUNCATED: TOKEN LIMIT]',
    );
  });

  test('adds a notice for a filtered reply', () => {
    expect(replyDetailLines({ finishReason: 'content_filter', model }, true)).toContain(
      '[REPLY FILTERED]',
    );
  });

  test('adds a notice when a finished reply has no text', () => {
    expect(replyDetailLines({ finishReason: 'stop', model }, false)).toContain(
      '[NO TEXT RETURNED]',
    );
  });

  test('adds the no text notice for an other finish reason', () => {
    expect(replyDetailLines({ finishReason: 'other', model }, false)).toContain(
      '[NO TEXT RETURNED]',
    );
  });

  test('keeps the truncation notice alone for an empty truncated reply', () => {
    const lines = replyDetailLines({ finishReason: 'length', model }, false);

    expect(lines).toContain('[OUTPUT TRUNCATED: TOKEN LIMIT]');
    expect(lines).not.toContain('[NO TEXT RETURNED]');
  });

  test('keeps the filter notice alone for an empty filtered reply', () => {
    const lines = replyDetailLines({ finishReason: 'content_filter', model }, false);

    expect(lines).toContain('[REPLY FILTERED]');
    expect(lines).not.toContain('[NO TEXT RETURNED]');
  });
});

describe('replyFooterLines', () => {
  const reply: ChatMessage = {
    role: 'model',
    text: 'Hello',
    timestamp: at,
    details: { finishReason: 'stop', model },
  };

  test('returns the details lines for a reply with details', () => {
    expect(replyFooterLines(reply)).toEqual(['NEMOTRON-3.5-LIGHTNING']);
  });

  test('returns only the stopped line for a stopped reply', () => {
    expect(replyFooterLines({ ...reply, stopped: true })).toEqual(['[STOPPED]']);
    expect(replyFooterLines({ ...reply, text: '', stopped: true })).toEqual(['[STOPPED]']);
  });

  test('returns nothing for the greeting, a user message and an error line', () => {
    expect(replyFooterLines({ role: 'model', text: 'hi', timestamp: at })).toEqual([]);
    expect(replyFooterLines({ role: 'user', text: 'hi', timestamp: at })).toEqual([]);
    expect(replyFooterLines({ role: 'model', text: 'ERR', timestamp: at, isError: true })).toEqual(
      [],
    );
  });
});
