import { describe, expect, test } from 'bun:test';
import { createChallengeStore } from './challenges';

describe('challenge store', () => {
  test('take returns the entry once', () => {
    const store = createChallengeStore();
    const id = store.put({ challenge: 'c', label: 'Mac' });
    expect(store.take(id)).toEqual({ challenge: 'c', label: 'Mac' });
    expect(store.take(id)).toBeNull();
  });

  test('expires after 5 minutes', () => {
    let t = 0;
    const store = createChallengeStore({ now: () => t });
    const id = store.put({ challenge: 'c' });
    t = 5 * 60_000 + 1;
    expect(store.take(id)).toBeNull();
  });

  test('is still valid at exactly 5 minutes', () => {
    let t = 0;
    const store = createChallengeStore({ now: () => t });
    const id = store.put({ challenge: 'c' });
    t = 5 * 60_000;
    expect(store.take(id)).toEqual({ challenge: 'c' });
  });

  test('unknown id returns null', () => {
    expect(createChallengeStore().take('missing')).toBeNull();
  });
});
