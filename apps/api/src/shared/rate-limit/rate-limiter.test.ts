import { describe, expect, test } from 'bun:test';
import { createRateLimiter } from './rate-limiter';

const DAY = 86_400_000;

describe('createRateLimiter', () => {
  test('blocks the 11th request within a minute', () => {
    let t = 0;
    const limiter = createRateLimiter({ now: () => t });
    for (let i = 0; i < 10; i++) {
      expect(limiter.check('a')).toEqual({ ok: true });
    }
    expect(limiter.check('a')).toEqual({ ok: false, retryAfterSeconds: 60 });
  });

  test('allows requests again after the minute passes', () => {
    let t = 0;
    const limiter = createRateLimiter({ now: () => t });
    for (let i = 0; i < 10; i++) {
      limiter.check('a');
    }
    expect(limiter.check('a').ok).toBe(false);
    t = 60_000;
    expect(limiter.check('a')).toEqual({ ok: true });
  });

  test('blocks the 61st request within 24 hours', () => {
    let t = 0;
    const limiter = createRateLimiter({ now: () => t });
    for (let i = 0; i < 60; i++) {
      t = i * 61_000;
      expect(limiter.check('a')).toEqual({ ok: true });
    }
    t = 60 * 61_000;
    expect(limiter.check('a')).toEqual({
      ok: false,
      retryAfterSeconds: Math.ceil((DAY - t) / 1000),
    });
  });

  test('keeps keys independent', () => {
    const limiter = createRateLimiter({ now: () => 0 });
    for (let i = 0; i < 10; i++) {
      limiter.check('a');
    }
    expect(limiter.check('a').ok).toBe(false);
    expect(limiter.check('b')).toEqual({ ok: true });
  });

  test('supports custom windows', () => {
    let t = 0;
    const limiter = createRateLimiter({ now: () => t, windows: [{ ms: 900_000, max: 10 }] });
    for (let i = 0; i < 10; i++) {
      expect(limiter.check('a')).toEqual({ ok: true });
    }
    expect(limiter.check('a')).toEqual({ ok: false, retryAfterSeconds: 900 });
    t = 900_000;
    expect(limiter.check('a')).toEqual({ ok: true });
  });

  test('forgets keys idle for more than 24 hours', () => {
    let t = 0;
    const limiter = createRateLimiter({ now: () => t });
    limiter.check('a');
    expect(limiter.size()).toBe(1);
    t = DAY + 1;
    limiter.check('b');
    expect(limiter.size()).toBe(1);
  });
});
