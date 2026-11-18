import {
  initialScreenPower,
  nextScreenPower,
  type ScreenPower,
  type ScreenPowerEvent,
} from '@/components/shared/Chassis/screen-power';

export type Program = 'portfolio' | 'dos';

export interface MachineState {
  power: ScreenPower;
  program: Program;
  diskInserted: boolean;
}

export type MachineEvent =
  | ScreenPowerEvent
  | { type: 'driveClicked' }
  | { type: 'portfolioBooted'; reducedMotion: boolean }
  | { type: 'caseHidden' };

export const pcCaseMediaQuery = '(min-width: 1440px) and (min-height: 600px)';
export const driveReadMs = 500;

export function initialMachineState(reducedMotion: boolean): MachineState {
  return { power: initialScreenPower(reducedMotion), program: 'portfolio', diskInserted: true };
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

    return { ...state, power: 'booting', program: 'portfolio' };
  }

  if (event.type === 'caseHidden') {
    return { ...state, diskInserted: true };
  }

  return { ...state, power: nextScreenPower(state.power, event) };
}
