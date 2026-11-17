import { describe, expect, test } from 'bun:test';
import type { StatsDay } from '@portfolio/shared/stats';
import {
  activityLevels,
  formatCount,
  formatRelativeTime,
  formatSeconds,
  formatShortCount,
  secondsCountUp,
  shortCountCountUp,
  todayVsAverageLevel,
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
    expect(formatShortCount(1_000)).toBe('1K');
    expect(formatShortCount(2_312)).toBe('2.3K');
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
    expect(formatShortCount(999_499)).toBe('999.5K');
    expect(formatShortCount(999_950)).toBe('1M');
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

describe('shortCountCountUp', () => {
  test('counts plain and whole values as they are', () => {
    expect(shortCountCountUp(812)).toEqual({
      display: '812',
      countTo: 812,
      unit: 'whole',
      suffix: '',
    });
    expect(shortCountCountUp(840_000)).toEqual({
      display: '840K',
      countTo: 840,
      unit: 'whole',
      suffix: 'K',
    });
  });

  test('counts values with a decimal in tenths', () => {
    expect(shortCountCountUp(2_312)).toEqual({
      display: '2.3K',
      countTo: 23,
      unit: 'tenths',
      suffix: 'K',
    });
    expect(shortCountCountUp(2_100_000)).toEqual({
      display: '2.1M',
      countTo: 21,
      unit: 'tenths',
      suffix: 'M',
    });
  });

  test('reads back as the short count', () => {
    for (const value of [0, 999, 1_000, 2_312, 99_949, 100_000, 999_950, 2_100_000]) {
      const countUp = shortCountCountUp(value);

      if (countUp === null) {
        throw new Error(`no count-up for ${value}`);
      }

      const { display, countTo, unit, suffix } = countUp;
      let counted = String(countTo);

      if (unit === 'tenths') {
        counted = `${Math.floor(countTo / 10)}.${countTo % 10}`;
      }

      expect(`${counted}${suffix}`).toBe(display);
      expect(display).toBe(formatShortCount(value));
    }
  });
});

describe('secondsCountUp', () => {
  test('counts the seconds in tenths', () => {
    expect(secondsCountUp(41234)).toEqual({
      display: '41.2s',
      countTo: 412,
      unit: 'tenths',
      suffix: 's',
    });
    expect(secondsCountUp(41960)).toEqual({
      display: '42.0s',
      countTo: 420,
      unit: 'tenths',
      suffix: 's',
    });
  });
});
