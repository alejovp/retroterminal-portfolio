import { describe, expect, it } from 'bun:test';
import {
  canClickDrive,
  canReset,
  initialMachineState,
  nextMachineState,
  type MachineEvent,
} from '@/components/machine/Chassis/machine-state';

const on = {
  power: 'on',
  program: 'portfolio',
  diskInserted: true,
  computer: 'on',
  dosStart: 'disk-error',
  bootKind: 'cold',
} as const;
const dosReady = {
  power: 'on',
  program: 'dos',
  diskInserted: true,
  computer: 'on',
  dosStart: 'disk-error',
  bootKind: 'cold',
} as const;

describe('initialMachineState', () => {
  it('starts booting the portfolio with the disk in', () => {
    expect(initialMachineState(false)).toEqual({
      power: 'booting',
      program: 'portfolio',
      diskInserted: true,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'cold',
    });
  });
});

describe('drive clicks', () => {
  it('ejects the disk and starts DOS when the screen is on', () => {
    expect(nextMachineState(on, { type: 'driveClicked' })).toEqual({
      power: 'on',
      program: 'dos',
      diskInserted: false,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'cold',
    });
  });

  it('ejects the disk and starts DOS when the screen is off', () => {
    expect(nextMachineState({ ...on, power: 'off' }, { type: 'driveClicked' })).toEqual({
      power: 'off',
      program: 'dos',
      diskInserted: false,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'cold',
    });
  });

  it('inserts the disk again and keeps the program', () => {
    const ejected = {
      power: 'on',
      program: 'dos',
      diskInserted: false,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'cold',
    } as const;

    expect(nextMachineState(ejected, { type: 'driveClicked' })).toEqual(dosReady);
  });

  it('ignores clicks while the power is changing', () => {
    for (const power of ['booting', 'powering-on', 'powering-off'] as const) {
      expect(nextMachineState({ ...on, power }, { type: 'driveClicked' })).toEqual({
        ...on,
        power,
      });
    }
  });
});

describe('portfolioBooted', () => {
  it('boots the portfolio from DOS with the disk in, as a warm boot', () => {
    expect(nextMachineState(dosReady, { type: 'portfolioBooted', reducedMotion: false })).toEqual({
      power: 'booting',
      program: 'portfolio',
      diskInserted: true,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'warm',
    });
  });

  it('goes straight to on with reduced motion', () => {
    expect(nextMachineState(dosReady, { type: 'portfolioBooted', reducedMotion: true })).toEqual(
      on,
    );
  });

  it('is ignored while the disk is out', () => {
    const ejected = { ...dosReady, diskInserted: false };

    expect(nextMachineState(ejected, { type: 'portfolioBooted', reducedMotion: false })).toEqual(
      ejected,
    );
  });

  it('is ignored while the power is not on', () => {
    const state = nextMachineState(
      { ...dosReady, power: 'powering-off' },
      { type: 'portfolioBooted', reducedMotion: false },
    );

    expect(state.power).toBe('powering-off');
  });
});

describe('caseHidden', () => {
  it('puts the disk back and keeps the program', () => {
    const ejected = {
      power: 'on',
      program: 'dos',
      diskInserted: false,
      computer: 'on',
      dosStart: 'disk-error',
      bootKind: 'cold',
    } as const;

    expect(nextMachineState(ejected, { type: 'caseHidden' })).toEqual(dosReady);
  });
});

describe('power events', () => {
  it('keeps the program and the disk through a power cycle', () => {
    const powerCycle: MachineEvent[] = [
      { type: 'powerButtonPressed', reducedMotion: false },
      { type: 'animationFinished' },
      { type: 'powerButtonPressed', reducedMotion: false },
      { type: 'animationFinished' },
    ];

    expect(powerCycle.reduce(nextMachineState, dosReady)).toEqual(dosReady);
  });
});

describe('canClickDrive', () => {
  it('is true only when the screen is on or off', () => {
    expect(canClickDrive('on')).toBe(true);
    expect(canClickDrive('off')).toBe(true);
    expect(canClickDrive('booting')).toBe(false);
    expect(canClickDrive('powering-on')).toBe(false);
    expect(canClickDrive('powering-off')).toBe(false);
  });
});

describe('computer power', () => {
  const press = (reducedMotion: boolean): MachineEvent => ({
    type: 'casePowerPressed',
    reducedMotion,
  });

  it('turns the computer off without touching the screen', () => {
    expect(nextMachineState(on, press(false))).toEqual({ ...on, computer: 'off' });
  });

  it('turning on with the screen on warm-boots the portfolio with the disk in', () => {
    expect(nextMachineState({ ...on, computer: 'off' }, press(false))).toEqual({
      ...on,
      power: 'booting',
      bootKind: 'warm',
    });
  });

  it('turning on with the disk out boots into DOS at a clean prompt', () => {
    const state = { ...on, computer: 'off', diskInserted: false } as const;

    expect(nextMachineState(state, press(false))).toEqual({
      ...on,
      diskInserted: false,
      program: 'dos',
      dosStart: 'prompt',
      power: 'booting',
      bootKind: 'warm',
    });
  });

  it('an eject after a hard disk boot shows the disk error again', () => {
    const bootedFromHardDisk = { ...dosReady, dosStart: 'prompt' } as const;

    expect(nextMachineState(bootedFromHardDisk, { type: 'driveClicked' })).toEqual({
      ...dosReady,
      diskInserted: false,
    });
  });

  it('turning on under reduced motion skips the boot screen', () => {
    expect(nextMachineState({ ...dosReady, computer: 'off' }, press(true))).toEqual(on);
  });

  it('turning on with the screen off only picks the program', () => {
    const state = { ...on, power: 'off', computer: 'off', diskInserted: false } as const;

    expect(nextMachineState(state, press(false))).toEqual({
      ...state,
      computer: 'on',
      program: 'dos',
      dosStart: 'prompt',
    });
  });

  it('turning off during the boot screen ends the boot', () => {
    expect(nextMachineState({ ...on, power: 'booting' }, press(false))).toEqual({
      ...on,
      computer: 'off',
    });
  });

  it('turning off keeps the screen animations', () => {
    expect(nextMachineState({ ...on, power: 'powering-off' }, press(false))).toEqual({
      ...on,
      power: 'powering-off',
      computer: 'off',
    });
  });

  it('a drive click with the computer off only moves the disk', () => {
    expect(nextMachineState({ ...on, computer: 'off' }, { type: 'driveClicked' })).toEqual({
      ...on,
      computer: 'off',
      diskInserted: false,
    });
  });

  it('portfolioBooted is ignored with the computer off', () => {
    const state = { ...dosReady, computer: 'off' } as const;

    expect(nextMachineState(state, { type: 'portfolioBooted', reducedMotion: false })).toBe(state);
  });

  it('caseHidden turns the computer back on', () => {
    const state = { ...on, computer: 'off', diskInserted: false } as const;

    expect(nextMachineState(state, { type: 'caseHidden' })).toEqual(on);
  });
});

describe('reset', () => {
  const reset = (reducedMotion: boolean): MachineEvent => ({
    type: 'resetPressed',
    reducedMotion,
  });

  it('reset warm-boots the program from the disk', () => {
    expect(nextMachineState(dosReady, reset(false))).toEqual({
      ...on,
      power: 'booting',
      bootKind: 'warm',
    });
  });

  it('reset under reduced motion goes straight to the program', () => {
    expect(nextMachineState(dosReady, reset(true))).toEqual(on);
  });

  it('reset with the screen off only picks the program', () => {
    const state = { ...on, power: 'off', diskInserted: false } as const;

    expect(nextMachineState(state, reset(false))).toEqual({
      ...state,
      program: 'dos',
      dosStart: 'prompt',
    });
  });

  it('reset is ignored while booting, animating or with the computer off', () => {
    for (const power of ['booting', 'powering-on', 'powering-off'] as const) {
      const state = { ...on, power };

      expect(nextMachineState(state, reset(false))).toBe(state);
    }

    const computerOff = { ...on, computer: 'off' } as const;

    expect(nextMachineState(computerOff, reset(false))).toBe(computerOff);
  });
});

describe('canReset', () => {
  it('is true only with the computer on and the screen on or off', () => {
    expect(canReset(on)).toBe(true);
    expect(canReset({ ...on, power: 'off' })).toBe(true);
    expect(canReset({ ...on, power: 'booting' })).toBe(false);
    expect(canReset({ ...on, computer: 'off' })).toBe(false);
  });
});
