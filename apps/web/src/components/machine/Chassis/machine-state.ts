import {
  initialScreenPower,
  nextScreenPower,
  type ScreenPower,
  type ScreenPowerEvent,
} from '@/components/machine/Chassis/screen-power';

export type Program = 'portfolio' | 'dos';

export type BootKind = 'cold' | 'warm';

export interface MachineState {
  power: ScreenPower;
  program: Program;
  diskInserted: boolean;
  bootKind: BootKind;
}

export type MachineEvent =
  | ScreenPowerEvent
  | { type: 'driveClicked' }
  | { type: 'portfolioBooted'; reducedMotion: boolean }
  | { type: 'caseHidden' };

export const pcCaseMediaQuery = '(min-width: 1440px) and (min-height: 680px)';
export const driveReadMs = 500;

export function initialMachineState(reducedMotion: boolean): MachineState {
  return {
    power: initialScreenPower(reducedMotion),
    program: 'portfolio',
    diskInserted: true,
    bootKind: 'cold',
  };
}

export function canClickDrive(power: ScreenPower): boolean {
  return power === 'on' || power === 'off';
}

export function nextMachineState(state: MachineState, event: MachineEvent): MachineState {
  if (event.type === 'driveClicked') {
    if (!canClickDrive(state.power)) {
      return state;
    }

    if (state.diskInserted) {
      return { ...state, program: 'dos', diskInserted: false };
    }

    return { ...state, diskInserted: true };
  }

  if (event.type === 'portfolioBooted') {
    if (state.program !== 'dos' || !state.diskInserted || state.power !== 'on') {
      return state;
    }

    if (event.reducedMotion) {
      return { ...state, program: 'portfolio' };
    }

    return { ...state, power: 'booting', program: 'portfolio', bootKind: 'warm' };
  }

  if (event.type === 'caseHidden') {
    return { ...state, diskInserted: true };
  }

  return { ...state, power: nextScreenPower(state.power, event) };
}
