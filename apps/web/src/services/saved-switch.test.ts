import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { loadSwitchState, saveSwitchState } from './saved-switch';

const storageKey = 'test-switch';

afterEach(() => {
  window.localStorage.clear();
});

describe('loadSwitchState', () => {
  test('is the default when nothing is saved', () => {
    expect(loadSwitchState(storageKey, 'on')).toBe('on');
    expect(loadSwitchState(storageKey, 'off')).toBe('off');
  });

  test('is the saved state', () => {
    window.localStorage.setItem(storageKey, 'off');

    expect(loadSwitchState(storageKey, 'on')).toBe('off');

    window.localStorage.setItem(storageKey, 'on');

    expect(loadSwitchState(storageKey, 'off')).toBe('on');
  });

  test('is the default when the saved value is unknown', () => {
    window.localStorage.setItem(storageKey, 'sideways');

    expect(loadSwitchState(storageKey, 'on')).toBe('on');
  });

  test('is the default when storage cannot be read', () => {
    const getItem = spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadSwitchState(storageKey, 'on')).toBe('on');

    getItem.mockRestore();
  });
});

describe('saveSwitchState', () => {
  test('saves the choice', () => {
    saveSwitchState(storageKey, 'off');

    expect(window.localStorage.getItem(storageKey)).toBe('off');
  });

  test('ignores storage that cannot be written', () => {
    const setItem = spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => saveSwitchState(storageKey, 'off')).not.toThrow();

    setItem.mockRestore();
  });
});
