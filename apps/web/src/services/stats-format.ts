import type { StatsDay } from '@portfolio/shared/stats';

const NO_VALUE = '—';
const MAX_LEVEL = 10;

export function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}

const compactCountFormat = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export type CountUp = {
  display: string;
  countTo: number;
  unit: 'whole' | 'tenths';
  suffix: string;
};

export function formatShortCount(value: number): string {
  return compactCountFormat.format(value);
}

export function shortCountCountUp(value: number): CountUp | null {
  const display = formatShortCount(value);
  const parts = /^(\d+)(?:\.(\d))?(\D*)$/.exec(display);

  if (!parts) {
    return null;
  }

  const whole = Number(parts[1]);
  const suffix = parts[3] ?? '';

  if (parts[2] === undefined) {
    return { display, countTo: whole, unit: 'whole', suffix };
  }

  return { display, countTo: whole * 10 + Number(parts[2]), unit: 'tenths', suffix };
}

function tenthsOfSecond(milliseconds: number): number {
  return Math.round(milliseconds / 100);
}

export function formatSeconds(milliseconds: number | null): string {
  if (milliseconds === null) {
    return NO_VALUE;
  }

  const tenths = tenthsOfSecond(milliseconds);

  return `${Math.floor(tenths / 10)}.${tenths % 10}s`;
}

export function secondsCountUp(milliseconds: number): CountUp {
  return {
    display: formatSeconds(milliseconds),
    countTo: tenthsOfSecond(milliseconds),
    unit: 'tenths',
    suffix: 's',
  };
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
