import { describe, expect, test } from 'bun:test';
import {
  READY_AFTER_HEALTH_MS,
  SKILLS_AFTER_MS,
  bootPhase,
  nextBootStepAt,
  visibleLines,
} from './boot-sequence';

const mountedAt = 10_000;

describe('bootPhase', () => {
  test('shows only the first line right after mount while the health check runs', () => {
    const input = { healthAt: null, mountedAt, now: mountedAt };
    expect(bootPhase(input)).toBe('init');
    expect(visibleLines(bootPhase(input))).toBe(1);
  });

  test('adds the second line while the health check is still running', () => {
    const input = { healthAt: null, mountedAt, now: mountedAt + SKILLS_AFTER_MS };
    expect(bootPhase(input)).toBe('skills');
    expect(visibleLines(bootPhase(input))).toBe(2);
  });

  test('keeps the second line for a few seconds after the health check answers', () => {
    const healthAt = mountedAt + 1000;
    expect(bootPhase({ healthAt, mountedAt, now: healthAt })).toBe('skills');
    expect(bootPhase({ healthAt, mountedAt, now: healthAt + READY_AFTER_HEALTH_MS - 1 })).toBe(
      'skills',
    );
  });

  test('shows the last line once that delay has passed', () => {
    const healthAt = mountedAt + 1000;
    const input = { healthAt, mountedAt, now: healthAt + READY_AFTER_HEALTH_MS };
    expect(bootPhase(input)).toBe('ready');
    expect(visibleLines(bootPhase(input))).toBe(3);
  });

  test('shows the second line at once when the health check answered before mount', () => {
    expect(bootPhase({ healthAt: mountedAt - 100, mountedAt, now: mountedAt })).toBe('skills');
  });

  test('shows every line at once for a visitor who already went through the sequence', () => {
    const healthAt = mountedAt - READY_AFTER_HEALTH_MS - 60_000;
    expect(bootPhase({ healthAt, mountedAt, now: mountedAt })).toBe('ready');
  });
});

describe('nextBootStepAt', () => {
  test('wakes up to show the second line', () => {
    expect(nextBootStepAt({ healthAt: null, mountedAt, now: mountedAt })).toBe(
      mountedAt + SKILLS_AFTER_MS,
    );
  });

  test('waits for the health check before scheduling the last line', () => {
    expect(nextBootStepAt({ healthAt: null, mountedAt, now: mountedAt + 5000 })).toBeNull();
  });

  test('schedules the last line after the health check answers', () => {
    const healthAt = mountedAt + 1000;
    expect(nextBootStepAt({ healthAt, mountedAt, now: healthAt })).toBe(
      healthAt + READY_AFTER_HEALTH_MS,
    );
  });

  test('has nothing left to schedule once ready', () => {
    const healthAt = mountedAt - READY_AFTER_HEALTH_MS;
    expect(nextBootStepAt({ healthAt, mountedAt, now: mountedAt })).toBeNull();
  });
});
