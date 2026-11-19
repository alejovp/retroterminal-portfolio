import { describe, expect, test } from 'bun:test';
import { initialScreenPower, nextScreenPower, type ScreenPower } from './screen-power';

const press = { type: 'powerButtonPressed', reducedMotion: false } as const;
const pressReduced = { type: 'powerButtonPressed', reducedMotion: true } as const;
const finished = { type: 'animationFinished' } as const;
const bootFinished = { type: 'bootFinished' } as const;

describe('initialScreenPower', () => {
  test('boots on page load', () => {
    expect(initialScreenPower(false)).toBe('booting');
  });

  test('starts on with reduced motion', () => {
    expect(initialScreenPower(true)).toBe('on');
  });
});

describe('nextScreenPower', () => {
  test('powers off from on', () => {
    expect(nextScreenPower('on', press)).toBe('powering-off');
    expect(nextScreenPower('on', pressReduced)).toBe('off');
  });

  test('powers on from off', () => {
    expect(nextScreenPower('off', press)).toBe('powering-on');
    expect(nextScreenPower('off', pressReduced)).toBe('on');
  });

  test('finishes the power animations', () => {
    expect(nextScreenPower('powering-off', finished)).toBe('off');
    expect(nextScreenPower('powering-on', finished)).toBe('on');
  });

  test('turns on when the boot finishes', () => {
    expect(nextScreenPower('booting', bootFinished)).toBe('on');
  });

  test('ignores presses while booting or animating', () => {
    const busyStates: ScreenPower[] = ['booting', 'powering-off', 'powering-on'];

    for (const state of busyStates) {
      expect(nextScreenPower(state, press)).toBe(state);
    }
  });

  test('ignores animation ends outside the power animations', () => {
    const restingStates: ScreenPower[] = ['on', 'off', 'booting'];

    for (const state of restingStates) {
      expect(nextScreenPower(state, finished)).toBe(state);
    }
  });

  test('ignores a boot end outside the boot', () => {
    const otherStates: ScreenPower[] = ['on', 'off', 'powering-off', 'powering-on'];

    for (const state of otherStates) {
      expect(nextScreenPower(state, bootFinished)).toBe(state);
    }
  });
});
