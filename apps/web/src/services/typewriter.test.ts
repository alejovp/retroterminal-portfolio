import { describe, expect, test } from 'bun:test';
import {
  advanceTypewriter,
  endsWithHalfCharacter,
  revealTargetLength,
  sliceWholeCharacters,
  TYPEWRITER_START,
  typedLengthOf,
} from './typewriter';

describe('advanceTypewriter', () => {
  test('types 50 characters per second', () => {
    expect(advanceTypewriter(TYPEWRITER_START, 100, 1000).position).toBe(50);
  });

  test('moves a fraction of a character in a short frame', () => {
    expect(advanceTypewriter(TYPEWRITER_START, 100, 16).position).toBeCloseTo(0.8);
  });

  test('shows a large backlog within 2 s', () => {
    const afterFirstSecond = advanceTypewriter(TYPEWRITER_START, 2000, 1000);

    expect(afterFirstSecond.position).toBe(1000);
    expect(afterFirstSecond.charsPerSecond).toBe(1000);

    const afterSecondSecond = advanceTypewriter(afterFirstSecond, 2000, 1000);

    expect(afterSecondSecond.position).toBe(2000);
    expect(afterSecondSecond.charsPerSecond).toBe(50);
  });

  test('raises the rate when more text arrives', () => {
    const typing = advanceTypewriter(TYPEWRITER_START, 100, 1000);

    expect(advanceTypewriter(typing, 3050, 1000).position).toBe(1550);
  });

  test('never passes the received length', () => {
    expect(advanceTypewriter(TYPEWRITER_START, 10, 1000).position).toBe(10);
  });

  test('does not move without elapsed time or when caught up', () => {
    expect(advanceTypewriter(TYPEWRITER_START, 100, 0).position).toBe(0);
    expect(advanceTypewriter(TYPEWRITER_START, 100, -5).position).toBe(0);
    expect(advanceTypewriter({ position: 5, charsPerSecond: 50 }, 5, 1000).position).toBe(5);
  });

  test('catches up fully after a long gap', () => {
    expect(advanceTypewriter(TYPEWRITER_START, 500, 60000).position).toBe(500);
  });
});

describe('typedLengthOf', () => {
  test('floors the position', () => {
    expect(typedLengthOf({ position: 10.9, charsPerSecond: 50 })).toBe(10);
  });
});

describe('endsWithHalfCharacter', () => {
  test('is true when the prefix ends with the first half of an emoji', () => {
    expect(endsWithHalfCharacter('Hi 😀', 4)).toBe(true);
  });

  test('is false when the prefix ends with a whole emoji', () => {
    expect(endsWithHalfCharacter('Hi 😀', 5)).toBe(false);
  });

  test('is false for plain text and an empty prefix', () => {
    expect(endsWithHalfCharacter('Hello', 3)).toBe(false);
    expect(endsWithHalfCharacter('Hello', 0)).toBe(false);
  });
});

describe('sliceWholeCharacters', () => {
  test('cuts plain text at the given length', () => {
    expect(sliceWholeCharacters('Hello world', 5)).toBe('Hello');
  });

  test('steps back instead of splitting an emoji', () => {
    expect(sliceWholeCharacters('Hi 😀 there', 4)).toBe('Hi ');
  });

  test('keeps a whole emoji', () => {
    expect(sliceWholeCharacters('Hi 😀 there', 5)).toBe('Hi 😀');
  });
});

describe('revealTargetLength', () => {
  test('leaves out a last half emoji while the text is streaming', () => {
    expect(revealTargetLength('Hi \uD83D', false)).toBe(3);
  });

  test('counts every code unit once the text is complete', () => {
    expect(revealTargetLength('Hi \uD83D', true)).toBe(4);
  });

  test('counts a whole emoji at the end', () => {
    expect(revealTargetLength('Hi 😀', false)).toBe(5);
  });
});
