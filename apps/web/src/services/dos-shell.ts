export type DosDrive = 'A' | 'C';

export interface DosShellState {
  drive: DosDrive;
  pendingCommand: string | null;
}

export interface DosShellResult {
  lines: string[];
  state: DosShellState;
  readsDriveA: boolean;
  effect: 'boot' | 'clear' | null;
}

export const initialDosShellState: DosShellState = { drive: 'C', pendingCommand: null };

export const dosErrorLines: string[] = [
  'Non-System disk or disk error',
  'Replace and strike any key when ready',
];

export const dosScrollbackLimit = 200;

export const dosCommandMaxLength = 127;

export interface DosCommandGuideEntry {
  command: string;
  description: string;
}

export const dosCommandGuide: DosCommandGuideEntry[] = [
  { command: 'DIR', description: 'list the files on the current drive' },
  { command: 'CLS', description: 'clear the screen' },
  { command: 'A: / C:', description: 'switch between the floppy and the hard disk' },
  { command: 'PORTFOLIO', description: 'run this site again (disk in, from drive A:)' },
];

const driveNotReadyLines = ['Not ready reading drive A', 'Abort, Retry, Fail?'];

const badCommandLines = ['Bad command or file name'];

const driveCListing = [
  ' Volume in drive C has no label',
  ' Directory of  C:\\',
  '',
  'COMMAND  COM    25307  11-18-26  12:00p',
  'AUTOEXEC BAT       64  11-18-26  12:00p',
  'CONFIG   SYS       32  11-18-26  12:00p',
  '        3 File(s)  41000960 bytes free',
];

const driveAListing = [
  ' Volume in drive A is PORTFOLIO',
  ' Directory of  A:\\',
  '',
  'PORTFOLIO EXE   64512  11-18-26  12:00p',
  '        1 File(s)    297472 bytes free',
];

export function dosPromptText(drive: DosDrive): string {
  return `${drive}:\\>`;
}

function succeed(
  state: DosShellState,
  lines: string[],
  readsDriveA: boolean,
  effect: DosShellResult['effect'],
): DosShellResult {
  return { lines, state, readsDriveA, effect };
}

function failReadingDriveA(state: DosShellState, command: string): DosShellResult {
  return {
    lines: driveNotReadyLines,
    state: { drive: state.drive, pendingCommand: command },
    readsDriveA: true,
    effect: null,
  };
}

export function runDosCommand(
  state: DosShellState,
  line: string,
  diskInserted: boolean,
): DosShellResult {
  const command = line.trim().toUpperCase();
  const idleState: DosShellState = { drive: state.drive, pendingCommand: null };

  if (command === '') {
    return succeed(idleState, [], false, null);
  }

  if (command === 'C:') {
    return succeed({ drive: 'C', pendingCommand: null }, [], false, null);
  }

  if (command === 'A:') {
    if (!diskInserted) {
      return failReadingDriveA(state, command);
    }

    return succeed({ drive: 'A', pendingCommand: null }, [], true, null);
  }

  if (command === 'CLS') {
    return succeed(idleState, [], false, 'clear');
  }

  if (command === 'DIR') {
    if (state.drive === 'C') {
      return succeed(idleState, driveCListing, false, null);
    }

    if (!diskInserted) {
      return failReadingDriveA(state, command);
    }

    return succeed(idleState, driveAListing, true, null);
  }

  if (command === 'PORTFOLIO' || command === 'PORTFOLIO.EXE') {
    if (state.drive === 'C') {
      return succeed(idleState, badCommandLines, false, null);
    }

    if (!diskInserted) {
      return failReadingDriveA(state, command);
    }

    return succeed(idleState, [], true, 'boot');
  }

  return succeed(idleState, badCommandLines, false, null);
}

export function answerDriveNotReady(
  state: DosShellState,
  key: string,
  diskInserted: boolean,
): DosShellResult | null {
  const pendingCommand = state.pendingCommand;

  if (pendingCommand === null) {
    return null;
  }

  const answer = key.toUpperCase();

  if (answer === 'R') {
    return runDosCommand(
      { drive: state.drive, pendingCommand: null },
      pendingCommand,
      diskInserted,
    );
  }

  if (answer === 'A' || answer === 'F') {
    return succeed({ drive: 'C', pendingCommand: null }, [], false, null);
  }

  return null;
}
