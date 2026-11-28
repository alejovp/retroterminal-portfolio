import { describe, expect, test } from 'bun:test';

import {
  answerDriveNotReady,
  dosCommandGuide,
  dosCommandMaxLength,
  dosErrorLines,
  dosPromptText,
  dosScrollbackLimit,
  initialDosShellState,
  runDosCommand,
} from './dos-shell';

const onC = initialDosShellState;
const onA = { drive: 'A', pendingCommand: null } as const;
const notReady = ['Not ready reading drive A', 'Abort, Retry, Fail?'];

describe('dos shell constants', () => {
  test('exposes the limits, error lines and initial state', () => {
    expect(initialDosShellState).toEqual({ drive: 'C', pendingCommand: null });
    expect(dosErrorLines).toEqual([
      'Non-System disk or disk error',
      'Replace and strike any key when ready',
    ]);
    expect(dosScrollbackLimit).toBe(200);
    expect(dosCommandMaxLength).toBe(127);
  });

  test('builds the prompt text for each drive', () => {
    expect(dosPromptText('C')).toBe('C:\\>');
    expect(dosPromptText('A')).toBe('A:\\>');
  });
});

describe('runDosCommand', () => {
  test('switches to drive A when the disk is inserted', () => {
    expect(runDosCommand(onC, 'a:', true)).toEqual({
      lines: [],
      state: onA,
      readsDriveA: true,
      effect: null,
    });
  });

  test('reports drive A not ready without a disk and waits for an answer', () => {
    expect(runDosCommand(onC, '  A:  ', false)).toEqual({
      lines: notReady,
      state: { drive: 'C', pendingCommand: 'A:' },
      readsDriveA: true,
      effect: null,
    });
  });

  test('switches back to drive C', () => {
    expect(runDosCommand(onA, 'c:', false).state).toEqual(onC);
  });

  test('reports drive A not ready for DIR without a disk', () => {
    expect(runDosCommand(onA, 'dir', false).lines).toEqual(notReady);
  });

  test('boots the portfolio from drive A', () => {
    expect(runDosCommand(onA, 'PORTFOLIO', true).effect).toBe('boot');
    expect(runDosCommand(onA, 'portfolio.exe', true).effect).toBe('boot');
  });

  test('does not find the portfolio on drive C', () => {
    expect(runDosCommand(onC, 'PORTFOLIO', true).lines).toEqual(['Bad command or file name']);
  });

  test('reports drive A not ready for PORTFOLIO without a disk', () => {
    expect(runDosCommand(onA, 'PORTFOLIO', false).lines).toEqual(notReady);
  });

  test('clears the screen with CLS', () => {
    expect(runDosCommand(onC, 'cls', true)).toMatchObject({ lines: [], effect: 'clear' });
  });

  test('ignores an empty line', () => {
    expect(runDosCommand(onC, '', true)).toEqual({
      lines: [],
      state: onC,
      readsDriveA: false,
      effect: null,
    });
  });

  test('rejects unknown commands', () => {
    expect(runDosCommand(onC, 'format c:', true).lines).toEqual(['Bad command or file name']);
  });

  test('lists drive C', () => {
    expect(runDosCommand(onC, 'DIR', true).lines).toEqual([
      ' Volume in drive C has no label',
      ' Directory of  C:\\',
      '',
      'COMMAND  COM    25307  11-18-26  12:00p',
      'AUTOEXEC BAT       64  11-18-26  12:00p',
      'CONFIG   SYS       32  11-18-26  12:00p',
      '        3 File(s)  41000960 bytes free',
    ]);
  });

  test('lists drive A', () => {
    expect(runDosCommand(onA, 'DIR', true).lines).toEqual([
      ' Volume in drive A is PORTFOLIO',
      ' Directory of  A:\\',
      '',
      'PORTFOLIO EXE   64512  11-18-26  12:00p',
      '        1 File(s)    297472 bytes free',
    ]);
  });
});

describe('answerDriveNotReady', () => {
  const waiting = { drive: 'C', pendingCommand: 'A:' } as const;

  test('retries the pending command', () => {
    expect(answerDriveNotReady(waiting, 'r', true)).toEqual({
      lines: [],
      state: onA,
      readsDriveA: true,
      effect: null,
    });
    expect(answerDriveNotReady(waiting, 'R', false)?.lines).toEqual(notReady);
  });

  test('aborts and fails back to drive C', () => {
    expect(answerDriveNotReady({ drive: 'A', pendingCommand: 'DIR' }, 'a', false)).toEqual({
      lines: [],
      state: onC,
      readsDriveA: false,
      effect: null,
    });
    expect(answerDriveNotReady(waiting, 'F', false)?.state).toEqual(onC);
  });

  test('ignores other keys', () => {
    expect(answerDriveNotReady(waiting, 'Enter', true)).toBeNull();
    expect(answerDriveNotReady(waiting, 'x', true)).toBeNull();
  });
});

describe('dosCommandGuide', () => {
  test('lists only commands the shell understands', () => {
    const guideCommands = dosCommandGuide.flatMap((entry) => entry.command.split(' / '));

    for (const command of guideCommands) {
      expect(runDosCommand(onA, command, true).lines).not.toEqual(['Bad command or file name']);
    }
  });
});
