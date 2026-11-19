export type ScreenPower = 'booting' | 'on' | 'powering-off' | 'off' | 'powering-on';

export type ScreenPowerEvent =
  | { type: 'powerButtonPressed'; reducedMotion: boolean }
  | { type: 'animationFinished' }
  | { type: 'bootFinished' };

export const powerOffMs = 600;
export const powerOnMs = 700;

export function initialScreenPower(reducedMotion: boolean): ScreenPower {
  if (reducedMotion) {
    return 'on';
  }

  return 'booting';
}

export function nextScreenPower(state: ScreenPower, event: ScreenPowerEvent): ScreenPower {
  if (event.type === 'powerButtonPressed') {
    if (state === 'on') {
      if (event.reducedMotion) {
        return 'off';
      }

      return 'powering-off';
    }

    if (state === 'off') {
      if (event.reducedMotion) {
        return 'on';
      }

      return 'powering-on';
    }

    return state;
  }

  if (event.type === 'animationFinished') {
    if (state === 'powering-off') {
      return 'off';
    }

    if (state === 'powering-on') {
      return 'on';
    }

    return state;
  }

  if (state === 'booting') {
    return 'on';
  }

  return state;
}
