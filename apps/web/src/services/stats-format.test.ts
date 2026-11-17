import { describe, expect, test } from 'bun:test';
import type { StatsDay } from '@portfolio/shared/stats';
import {
  activityLevels,
  formatCount,
  formatRelativeTime,
  formatSeconds,
  formatShortCount,
  shortCountParts,
  todayVsAverageLevel,
  wholeAndRest,
} from './stats-format';

const now = Date.parse('2026-11-16T12:00:00.000Z');

const dayWith = (questions: number): StatsDay => ({
  day: '2026-11-16',
  questions,
  averageThinkingMs: null,
  outputTokens: 0,
});

describe('formatCount', () => {
  test('groups thousands', () => {
    expect(formatCount(1284)).toBe('1,284');
    expect(formatCount(0)).toBe('0');
  });
});

describe('formatShortCount', () => {
  test('keeps values below 1,000 plain', () => {
    expect(formatShortCount(0)).toBe('0');
    expect(formatShortCount(950)).toBe('950');
    expect(formatShortCount(999)).toBe('999');
  });

  test('uses one decimal below 100 in the scaled unit', () => {
    expect(formatShortCount(1_000)).toBe('1.0K');
    expect(formatShortCount(12_500)).toBe('12.5K');
    expect(formatShortCount(99_949)).toBe('99.9K');
    expect(formatShortCount(2_100_000)).toBe('2.1M');
  });

  test('drops the decimal from 100 in the scaled unit', () => {
    expect(formatShortCount(100_000)).toBe('100K');
    expect(formatShortCount(99_950)).toBe('100K');
    expect(formatShortCount(840_000)).toBe('840K');
    expect(formatShortCount(150_000_000)).toBe('150M');
  });

  test('moves up to millions instead of showing 1000K', () => {
    expect(formatShortCount(999_499)).toBe('999K');
    expect(formatShortCount(999_950)).toBe('1.0M');
  });
});

describe('formatSeconds', () => {
  test('rounds to one decimal', () => {
    expect(formatSeconds(41234)).toBe('41.2s');
    expect(formatSeconds(500)).toBe('0.5s');
  });

  test('shows a dash without a value', () => {
    expect(formatSeconds(null)).toBe('—');
  });
});

describe('formatRelativeTime', () => {
  test('shows a dash without a time', () => {
    expect(formatRelativeTime(null, now)).toBe('—');
  });

  test('shows just now under a minute and for the future', () => {
    expect(formatRelativeTime('2026-11-16T11:59:30.000Z', now)).toBe('just now');
    expect(formatRelativeTime('2026-11-16T12:00:30.000Z', now)).toBe('just now');
  });

  test('floors minutes, hours and days', () => {
    expect(formatRelativeTime('2026-11-16T11:59:00.000Z', now)).toBe('1 min ago');
    expect(formatRelativeTime('2026-11-16T11:53:30.000Z', now)).toBe('6 min ago');
    expect(formatRelativeTime('2026-11-16T09:00:00.000Z', now)).toBe('3 h ago');
    expect(formatRelativeTime('2026-11-14T11:00:00.000Z', now)).toBe('2 d ago');
  });
});

describe('activityLevels', () => {
  test('scales to the busiest day with at least 1 for a busy day', () => {
    expect(activityLevels([dayWith(0), dayWith(1), dayWith(5), dayWith(100)])).toEqual([
      0, 1, 1, 10,
    ]);
  });

  test('is all zero when nothing happened', () => {
    expect(activityLevels([dayWith(0), dayWith(0)])).toEqual([0, 0]);
  });
});

describe('todayVsAverageLevel', () => {
  test('clamps to 10', () => {
    expect(todayVsAverageLevel(6, [2, 2, 2])).toBe(10);
  });

  test('is 5 on an average day', () => {
    expect(todayVsAverageLevel(2, [2, 2, 2])).toBe(5);
  });

  test('is 0 when the average is 0', () => {
    expect(todayVsAverageLevel(0, [0, 0])).toBe(0);
    expect(todayVsAverageLevel(3, [0, 0])).toBe(0);
  });
});

describe('wholeAndRest', () => {
  test('splits the seconds for the count-up', () => {
    expect(wholeAndRest(41234)).toEqual({ whole: 41, rest: '.2s' });
    expect(wholeAndRest(41960)).toEqual({ whole: 42, rest: '.0s' });
  });
});

describe('shortCountParts', () => {
  test('splits the short count for the count-up', () => {
    expect(shortCountParts(812)).toEqual({ whole: 812, rest: '' });
    expect(shortCountParts(12_500)).toEqual({ whole: 12, rest: '.5K' });
    expect(shortCountParts(840_000)).toEqual({ whole: 840, rest: 'K' });
    expect(shortCountParts(2_100_000)).toEqual({ whole: 2, rest: '.1M' });
  });

  test('reads back as the short count', () => {
    for (const value of [0, 999, 1_000, 99_949, 100_000, 999_950, 2_100_000]) {
      const { whole, rest } = shortCountParts(value);

      expect(`${whole}${rest}`).toBe(formatShortCount(value));
    }
  });
});
