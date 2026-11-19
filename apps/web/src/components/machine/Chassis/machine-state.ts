import {
  initialScreenPower,
  nextScreenPower,
  type ScreenPower,
  type ScreenPowerEvent,
} from '@/components/machine/Chassis/screen-power';

export type Program = 'portfolio' | 'dos';

export type BootKind = 'cold' | 'warm';

export type ComputerPower = 'on' | 'off';

export type DosStart = 'disk-error' | 'prompt';

export interface MachineState {
  power: ScreenPower;
  program: Program;
  diskInserted: boolean;
  computer: ComputerPower;
  dosStart: DosStart;
  bootKind: BootKind;
}

export type MachineEvent =
  | ScreenPowerEvent
  | { type: 'driveClicked' }
  | { type: 'portfolioBooted'; reducedMotion: boolean }
  | { type: 'casePowerPressed'; reducedMotion: boolean }
  | { type: 'resetPressed'; reducedMotion: boolean }
  | { type: 'caseHidden' };

export const pcCaseMediaQuery = '(min-width: 1440px) and (min-height: 680px)';
export const driveReadMs = 500;

export function initialMachineState(reducedMotion: boolean): MachineState {
  return {
    power: initialScreenPower(reducedMotion),
    program: 'portfolio',
    diskInserted: true,
    computer: 'on',
    dosStart: 'disk-error',
    bootKind: 'cold',
  };
}

export function canClickDrive(power: ScreenPower): boolean {
  return power === 'on' || power === 'off';
}

export function canReset(state: MachineState): boolean {
  return state.computer === 'on' && (state.power === 'on' || state.power === 'off');
}

function bootIntoProgram(state: MachineState, reducedMotion: boolean): MachineState {
  let booted: MachineState = { ...state, program: 'portfolio' };

  if (!state.diskInserted) {
    booted = { ...state, program: 'dos', dosStart: 'prompt' };
  }

  if (state.power !== 'on' || reducedMotion) {
    return booted;
  }

  return { ...booted, power: 'booting', bootKind: 'warm' };
}

function pressCasePower(state: MachineState, reducedMotion: boolean): MachineState {
  if (state.computer === 'off') {
    return bootIntoProgram({ ...state, computer: 'on' }, reducedMotion);
  }

  if (state.power === 'booting') {
    return { ...state, computer: 'off', power: 'on' };
  }

  return { ...state, computer: 'off' };
}

export function nextMachineState(state: MachineState, event: MachineEvent): MachineState {
  if (event.type === 'driveClicked') {
    if (!canClickDrive(state.power)) {
      return state;
    }

    if (state.computer === 'off') {
      return { ...state, diskInserted: !state.diskInserted };
    }

    if (state.diskInserted) {
      return { ...state, program: 'dos', dosStart: 'disk-error', diskInserted: false };
    }

    return { ...state, diskInserted: true };
  }

  if (event.type === 'portfolioBooted') {
    if (
      state.computer === 'off' ||
      state.program !== 'dos' ||
      !state.diskInserted ||
      state.power !== 'on'
    ) {
      return state;
    }

    if (event.reducedMotion) {
      return { ...state, program: 'portfolio' };
    }

    return { ...state, power: 'booting', program: 'portfolio', bootKind: 'warm' };
  }

  if (event.type === 'casePowerPressed') {
    return pressCasePower(state, event.reducedMotion);
  }

  if (event.type === 'resetPressed') {
    if (!canReset(state)) {
      return state;
    }

    return bootIntoProgram(state, event.reducedMotion);
  }

  if (event.type === 'caseHidden') {
    return { ...state, diskInserted: true, computer: 'on' };
  }

  return { ...state, power: nextScreenPower(state.power, event) };
}
