import { describe, expect, test } from 'bun:test';
import {
  isScrollMotionOn,
  panelIndexForProgress,
  panelSwitchProgress,
  pinnedProgress,
} from './scroll-motion';

describe('isScrollMotionOn', () => {
  const supported = { supportsScrollTimeline: true, prefersReducedMotion: false };

  test('is on when supported, motion is allowed and the switch is not off', () => {
    expect(isScrollMotionOn({ ...supported, scrollEffects: 'on' })).toBe(true);
    expect(isScrollMotionOn({ ...supported, scrollEffects: null })).toBe(true);
  });

  test('is off with the switch off, reduced motion or no scroll timelines', () => {
    expect(isScrollMotionOn({ ...supported, scrollEffects: 'off' })).toBe(false);
    expect(
      isScrollMotionOn({ ...supported, prefersReducedMotion: true, scrollEffects: 'on' }),
    ).toBe(false);
    expect(
      isScrollMotionOn({ ...supported, supportsScrollTimeline: false, scrollEffects: 'on' }),
    ).toBe(false);
  });
});

describe('pinnedProgress', () => {
  test('is the share of the pin scrolled, kept between 0 and 1', () => {
    expect(pinnedProgress(500, 1000)).toBe(0.5);
    expect(pinnedProgress(-200, 1000)).toBe(0);
    expect(pinnedProgress(1500, 1000)).toBe(1);
    expect(pinnedProgress(100, 0)).toBe(0);
  });
});

describe('panelIndexForProgress', () => {
  test('switches to the second panel in the middle of the slide', () => {
    expect(panelIndexForProgress(0)).toBe(0);
    expect(panelIndexForProgress(panelSwitchProgress - 0.01)).toBe(0);
    expect(panelIndexForProgress(panelSwitchProgress)).toBe(1);
    expect(panelIndexForProgress(1)).toBe(1);
  });
});
