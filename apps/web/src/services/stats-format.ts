import type { StatsDay } from '@portfolio/shared/stats';

const NO_VALUE = '—';
const MAX_LEVEL = 10;

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

function scaleWithSuffix(value: number, divisor: number, suffix: string): string {
  const scaled = value / divisor;

  if (scaled < 100) {
    const tenths = Math.round(scaled * 10);

    if (tenths < 1000) {
      return `${(tenths / 10).toFixed(1)}${suffix}`;
    }
  }

  return `${Math.round(scaled)}${suffix}`;
}

export function formatShortCount(value: number): string {
  if (value < 1000) {
    return String(value);
  }

  if (Math.round(value / 1000) < 1000) {
    return scaleWithSuffix(value, 1000, 'K');
  }

  return scaleWithSuffix(value, 1_000_000, 'M');
}

export function shortCountParts(value: number): { whole: number; rest: string } {
  const shortCount = formatShortCount(value);
  const wholeDigits = /^\d+/.exec(shortCount)?.[0] ?? '0';

  return { whole: Number(wholeDigits), rest: shortCount.slice(wholeDigits.length) };
}

export function wholeAndRest(milliseconds: number): { whole: number; rest: string } {
  const tenths = Math.round(milliseconds / 100);

  return { whole: Math.floor(tenths / 10), rest: `.${tenths % 10}s` };
}

export function formatSeconds(milliseconds: number | null): string {
  if (milliseconds === null) {
    return NO_VALUE;
  }

  const { whole, rest } = wholeAndRest(milliseconds);

  return `${whole}${rest}`;
}

export function formatRelativeTime(isoTime: string | null, now: number): string {
  if (isoTime === null) {
    return NO_VALUE;
  }

  const elapsedSeconds = (now - Date.parse(isoTime)) / 1000;

  if (elapsedSeconds < 60) {
    return 'just now';
  }

  const minutes = Math.floor(elapsedSeconds / 60);

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} h ago`;
  }

  return `${Math.floor(hours / 24)} d ago`;
}

export function activityLevels(days: StatsDay[]): number[] {
  const busiest = Math.max(0, ...days.map((day) => day.questions));

  return days.map((day) => {
    if (busiest === 0 || day.questions === 0) {
      return 0;
    }

    return Math.max(1, Math.round((MAX_LEVEL * day.questions) / busiest));
  });
}

export function todayVsAverageLevel(todayValue: number, dailyValues: number[]): number {
  const total = dailyValues.reduce((sum, value) => sum + value, 0);
  const average = dailyValues.length === 0 ? 0 : total / dailyValues.length;

  if (average === 0) {
    return 0;
  }

  return Math.min(MAX_LEVEL, Math.max(0, Math.round((5 * todayValue) / average)));
}
