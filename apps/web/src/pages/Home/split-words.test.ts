import { describe, expect, test } from 'bun:test';
import { splitWords } from './split-words';

describe('splitWords', () => {
  test('splits on single spaces and keeps punctuation', () => {
    expect(splitWords('a b, c.')).toEqual(['a', 'b,', 'c.']);
  });

  test('ignores repeated spaces', () => {
    expect(splitWords('  a   b ')).toEqual(['a', 'b']);
  });
});
