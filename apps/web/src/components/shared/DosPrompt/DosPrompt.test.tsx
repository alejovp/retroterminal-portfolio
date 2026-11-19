import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, mock } from 'bun:test';
import { fireEvent, render, screen } from '@tests/test-utils';
import { dosErrorLines } from '@/services/dos-shell';
import { DosPrompt } from './DosPrompt';

function renderPrompt(options: { diskInserted?: boolean; focusSignal?: number } = {}) {
  const onDriveRead = mock(() => {});
  const onBoot = mock(() => {});
  const props = {
    diskInserted: options.diskInserted ?? false,
    focusSignal: options.focusSignal ?? 0,
    onDriveRead,
    onBoot,
  };
  const result = render(<DosPrompt {...props} />);

  return {
    ...result,
    props,
    onDriveRead,
    onBoot,
    input: screen.getByRole('textbox', { name: 'DOS command' }),
  };
}

describe('DosPrompt', () => {
  it('shows the disk error, the prompt and the hint', () => {
    renderPrompt();

    const log = screen.getByRole('log');

    for (const line of dosErrorLines) {
      expect(log).toHaveTextContent(line);
    }

    expect(screen.getByText('C:\\>')).toBeInTheDocument();
    expect(
      screen.getByText(
        'INSERT THE DISK, TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT',
      ),
    ).toBeInTheDocument();
  });

  it('starts at a clean prompt after a boot from the hard disk', () => {
    render(
      <DosPrompt
        diskInserted={false}
        startsWithDiskError={false}
        focusSignal={0}
        onDriveRead={() => {}}
        onBoot={() => {}}
      />,
    );

    const log = screen.getByRole('log');

    for (const line of dosErrorLines) {
      expect(log).not.toHaveTextContent(line);
    }

    expect(screen.getByText('C:\\>')).toBeInTheDocument();
  });

  it('shows the short hint while the disk is in', () => {
    renderPrompt({ diskInserted: true });

    expect(
      screen.getByText(
        'TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT',
      ),
    ).toBeInTheDocument();
  });

  it('starts the hint with a bulb icon instead of a TIP: label', () => {
    renderPrompt();

    const icon = screen.getByTestId('dos-hint-icon');

    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon.parentElement?.firstElementChild).toBe(icon);
    expect(icon.parentElement).not.toHaveTextContent('TIP:');
  });

  it('describes the input with the hint', () => {
    const { input } = renderPrompt();

    expect(input).toHaveAccessibleDescription(
      'Tip: INSERT THE DISK, TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT',
    );
  });

  it('focuses the input on mount, on a new focus signal and on a click', async () => {
    const { input, rerender, props, user } = renderPrompt();

    expect(input).toHaveFocus();

    input.blur();
    rerender(
      <DosPrompt
        {...props}
        focusSignal={1}
      />,
    );

    expect(input).toHaveFocus();

    input.blur();
    await user.click(screen.getByRole('log'));

    expect(input).toHaveFocus();
  });

  it('echoes the line and the output', async () => {
    const { input, user, onDriveRead } = renderPrompt({ diskInserted: true });

    await user.type(input, 'A:{Enter}');

    expect(screen.getByRole('log')).toHaveTextContent('C:\\>A:');
    expect(screen.getByText('A:\\>')).toBeInTheDocument();
    expect(input).toHaveValue('');
    expect(onDriveRead).toHaveBeenCalledTimes(1);
  });

  it('asks Abort, Retry, Fail? and takes one key', async () => {
    const { input, user, onDriveRead, rerender, props } = renderPrompt();

    await user.type(input, 'A:{Enter}');

    const log = screen.getByRole('log');
    const promptRow = screen.getByTestId('dos-prompt-row');

    expect(log).toHaveTextContent('Abort, Retry, Fail?');
    expect(promptRow).toHaveAttribute('data-waiting', 'true');

    const lineCount = log.children.length;

    await user.keyboard('{Enter}');
    await user.keyboard('x');

    expect(log.children.length).toBe(lineCount);
    expect(input).toHaveValue('');
    expect(promptRow).toHaveAttribute('data-waiting', 'true');

    rerender(
      <DosPrompt
        {...props}
        diskInserted
      />,
    );
    await user.keyboard('r');

    expect(log).toHaveTextContent('Abort, Retry, Fail?r');
    expect(screen.getByText('A:\\>')).toBeInTheDocument();
    expect(promptRow).toHaveAttribute('data-waiting', 'false');
    expect(onDriveRead).toHaveBeenCalledTimes(2);
  });

  it('boots from drive A', async () => {
    const { input, user, onBoot } = renderPrompt({ diskInserted: true });

    await user.type(input, 'A:{Enter}');
    await user.type(input, 'PORTFOLIO{Enter}');

    expect(onBoot).toHaveBeenCalledTimes(1);
  });

  it('clears the screen', async () => {
    const { input, user } = renderPrompt();

    await user.type(input, 'CLS{Enter}');

    const log = screen.getByRole('log');

    expect(log).not.toHaveTextContent(dosErrorLines[0]);
    expect(log.children.length).toBe(0);
    expect(screen.getByText('C:\\>')).toBeInTheDocument();
  });

  it('keeps the last 200 lines', async () => {
    const { input, user } = renderPrompt();

    await user.type(input, '{Enter>210/}');

    const log = screen.getByRole('log');

    expect(log).not.toHaveTextContent(dosErrorLines[0]);
    expect(log.children.length).toBe(200);
  });

  it('turns off browser helpers on the input', () => {
    const { input } = renderPrompt();

    expect(input).toHaveAttribute('maxlength', '127');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocapitalize', 'off');
  });

  it('lets Tab through and ignores Ctrl+R while the question waits', async () => {
    const { input, user, onDriveRead } = renderPrompt();

    await user.type(input, 'A:{Enter}');

    const log = screen.getByRole('log');
    const lineCount = log.children.length;

    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'r', ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'r', metaKey: true })).toBe(true);
    expect(log.children.length).toBe(lineCount);
    expect(onDriveRead).toHaveBeenCalledTimes(1);
  });

  it('starts at the top and keeps the newest lines in view', async () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'dos-prompt.css'), 'utf8');

    expect(stylesheet).toMatch(/^\.dos-scroll \{[^}]*overflow: hidden;/m);
    expect(stylesheet).not.toMatch(/^\.dos-scroll \{[^}]*justify-content/m);

    const { input, user, container } = renderPrompt();
    const scrollElement = container.querySelector('.dos-scroll') as HTMLElement;

    Object.defineProperty(scrollElement, 'scrollHeight', { value: 480, configurable: true });

    await user.type(input, 'DIR{Enter}');

    expect(scrollElement.scrollTop).toBe(480);
  });
  it('draws an underscore cursor right after the typed text', async () => {
    const { user, input } = renderPrompt();
    const stylesheet = readFileSync(join(import.meta.dir, 'dos-prompt.css'), 'utf8');
    const cursorRule = stylesheet.slice(stylesheet.indexOf('.dos-cursor::after {'));

    await user.type(input, 'DI');

    expect(input).not.toHaveAttribute('size');
    expect(input.closest('.dos-input-field')?.querySelector('.dos-input-mirror')).toHaveTextContent(
      'DI',
    );
    expect(cursorRule.slice(0, cursorRule.indexOf('}'))).toContain('content: "_";');
  });

  it('keeps the hint near the bottom of the screen, with a gap above it', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'dos-prompt.css'), 'utf8');
    const promptRule = stylesheet.slice(stylesheet.indexOf('.dos-prompt {'));
    const hintRule = stylesheet.slice(stylesheet.indexOf('.dos-hint {'));

    expect(promptRule.slice(0, promptRule.indexOf('}'))).toContain(
      'padding-bottom: var(--dos-hint-bottom);',
    );
    expect(hintRule.slice(0, hintRule.indexOf('}'))).toContain('margin-top: var(--dos-hint-gap);');
    expect(stylesheet).toContain('--dos-hint-gap: 2rem;');
    expect(stylesheet).toContain('--dos-hint-bottom: 20px;');
  });
});
