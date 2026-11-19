import { render, screen, stubFetch, stubReducedMotion } from '@tests/test-utils';
import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MonitorChassis, type MonitorChassisProps } from './MonitorChassis';

const monitorStylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');

function renderMonitor(overrides: Partial<MonitorChassisProps> = {}) {
  const props: MonitorChassisProps = {
    power: 'on',
    program: 'portfolio',
    bootKind: 'cold',
    diskInserted: true,
    dosFocusSignal: 0,
    onPowerButtonPressed: () => {},
    onPowerAnimationFinished: () => {},
    onBootFinished: () => {},
    onDriveRead: () => {},
    onBootPortfolio: () => {},
    children: <p>Page content</p>,
    ...overrides,
  };

  return render(<MonitorChassis {...props} />);
}

beforeEach(() => {
  stubReducedMotion(false);
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('MonitorChassis', () => {
  test('puts the screen, the PWR button and the AVP-2026 badge in the chassis', async () => {
    const onPowerButtonPressed = mock(() => {});
    const { container, user } = renderMonitor({ onPowerButtonPressed });

    expect(container.querySelector('.monitor-chassis [data-power="on"]')).not.toBeNull();
    expect(screen.getByText('AVP-2026')).toHaveClass('chassis-label');

    await user.click(screen.getByRole('button', { name: 'Power off' }));

    expect(onPowerButtonPressed).toHaveBeenCalledTimes(1);
  });

  test('shows the DOS screen and hides the page while the program is dos', () => {
    renderMonitor({ program: 'dos' });

    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
    expect(screen.getByText('Page content').closest('[data-screen-content]')).toHaveAttribute(
      'inert',
    );
  });

  test('keeps the screen border dark under the light chassis theme', () => {
    const lightRule = monitorStylesheet.slice(
      monitorStylesheet.indexOf(':root[data-chassis-theme="light"] .monitor-chassis {'),
    );

    expect(monitorStylesheet).toContain('--monitor-aperture-border: #151515;');
    expect(lightRule.slice(0, lightRule.indexOf('}'))).not.toContain('--monitor-aperture-border');
  });

  test('leaves a gap between the AVP-2026 badge and its rule', () => {
    const { container } = renderMonitor();
    const badgeRule = monitorStylesheet.slice(monitorStylesheet.indexOf('.monitor-badge {'));

    expect(container.querySelector('.monitor-badge')).toContainElement(
      screen.getByText('AVP-2026'),
    );
    expect(badgeRule.slice(0, badgeRule.indexOf('}'))).toContain('gap: 5px;');
  });
});
