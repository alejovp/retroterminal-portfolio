import { describe, expect, it } from 'bun:test';
import {
  canClickDrive,
  initialMachineState,
  nextMachineState,
  type MachineEvent,
} from '@/components/machine/Chassis/machine-state';

const on = { power: 'on', program: 'portfolio', diskInserted: true, bootKind: 'cold' } as const;
const dosReady = { power: 'on', program: 'dos', diskInserted: true, bootKind: 'cold' } as const;

describe('initialMachineState', () => {
  it('starts booting the portfolio with the disk in', () => {
    expect(initialMachineState(false)).toEqual({
      power: 'booting',
      program: 'portfolio',
      diskInserted: true,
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
      bootKind: 'cold',
    });
  });

  it('ejects the disk and starts DOS when the screen is off', () => {
    expect(nextMachineState({ ...on, power: 'off' }, { type: 'driveClicked' })).toEqual({
      power: 'off',
      program: 'dos',
      diskInserted: false,
      bootKind: 'cold',
    });
  });

  it('inserts the disk again and keeps the program', () => {
    const ejected = { power: 'on', program: 'dos', diskInserted: false, bootKind: 'cold' } as const;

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
    const ejected = { power: 'on', program: 'dos', diskInserted: false, bootKind: 'cold' } as const;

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
