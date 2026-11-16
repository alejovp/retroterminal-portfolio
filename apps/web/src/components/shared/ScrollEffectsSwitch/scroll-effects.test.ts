import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { loadScrollEffects, saveScrollEffects, scrollEffectsStorageKey } from './scroll-effects';

afterEach(() => {
  window.localStorage.clear();
});

describe('loadScrollEffects', () => {
  test('is on when nothing is saved', () => {
    expect(loadScrollEffects()).toBe('on');
  });

  test('is off when off was saved', () => {
    window.localStorage.setItem(scrollEffectsStorageKey, 'off');

    expect(loadScrollEffects()).toBe('off');
  });

  test('is on when the saved value is unknown', () => {
    window.localStorage.setItem(scrollEffectsStorageKey, 'sideways');

    expect(loadScrollEffects()).toBe('on');
  });

  test('is on when storage cannot be read', () => {
    const getItem = spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadScrollEffects()).toBe('on');

    getItem.mockRestore();
  });
});

describe('saveScrollEffects', () => {
  test('saves the choice', () => {
    saveScrollEffects('off');

    expect(window.localStorage.getItem(scrollEffectsStorageKey)).toBe('off');
  });

  test('ignores storage that cannot be written', () => {
    const setItem = spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => saveScrollEffects('off')).not.toThrow();

    setItem.mockRestore();
  });
});
