import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MonitorPowerButton } from './MonitorPowerButton';

const stylesheet = readFileSync(join(import.meta.dir, 'monitor-power-button.css'), 'utf8');

describe('MonitorPowerButton', () => {
  test('is named by what pressing it does', () => {
    const { rerender } = render(
      <MonitorPowerButton
        power="on"
        onPress={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Power off' })).toBeInTheDocument();

    rerender(
      <MonitorPowerButton
        power="off"
        onPress={() => {}}
      />,
    );

    expect(screen.getByRole('button', { name: 'Power on' })).toBeInTheDocument();
  });

  test('calls onPress', async () => {
    const onPress = mock(() => {});
    const { user } = render(
      <MonitorPowerButton
        power="on"
        onPress={onPress}
      />,
    );

    await user.click(screen.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('draws a period square key that shares the chassis key style, with the PWR label', () => {
    render(
      <MonitorPowerButton
        power="on"
        onPress={() => {}}
      />,
    );

    expect(screen.getByRole('button')).toContainElement(screen.getByTestId('monitor-power-key'));
    expect(screen.getByText('PWR')).toHaveClass('chassis-label');
    expect(stylesheet).toContain('background: var(--chassis-key-face);');
    expect(stylesheet).toContain('box-shadow: var(--chassis-key-shadow);');
  });

  test('sinks the key into its frame while the button is held, easing only under no-preference', () => {
    render(
      <MonitorPowerButton
        power="on"
        onPress={() => {}}
      />,
    );

    const pressedRule = stylesheet.slice(
      stylesheet.indexOf('.monitor-power-button:active .monitor-power-key {'),
    );
    const motionStart = stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)');

    expect(screen.getByRole('button')).toHaveClass('monitor-power-button');
    expect(pressedRule.slice(0, pressedRule.indexOf('}'))).toContain(
      'box-shadow: var(--chassis-key-pressed-shadow);',
    );
    expect(stylesheet.slice(0, motionStart)).not.toContain('transition');
    expect(stylesheet.slice(motionStart)).toContain('box-shadow 0.08s ease-out');
  });
});
