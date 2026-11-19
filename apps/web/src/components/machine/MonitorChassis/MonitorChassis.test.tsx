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
    computer: 'on',
    dosStart: 'disk-error',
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

  test('sinks the screen into a wide sloped bezel shaded smoothly from the top slope to the bottom slope', () => {
    const { container } = renderMonitor();
    const recessRule = monitorStylesheet.slice(
      monitorStylesheet.indexOf('.monitor-screen-recess {'),
    );
    const recessDeclarations = recessRule.slice(0, recessRule.indexOf('\n}'));
    const wideRules = monitorStylesheet.slice(
      monitorStylesheet.indexOf('@media (min-width: 768px)'),
    );
    const lightRule = monitorStylesheet.slice(
      monitorStylesheet.indexOf(':root[data-chassis-theme="light"] .monitor-chassis {'),
    );
    const lightDeclarations = lightRule.slice(0, lightRule.indexOf('\n}'));

    expect(container.querySelector('.monitor-screen-recess > .monitor-aperture')).not.toBeNull();
    expect(recessDeclarations).toContain('padding: var(--monitor-recess-depth);');
    expect(recessDeclarations).toContain('var(--monitor-slope-top),');
    expect(recessDeclarations).toContain(
      'var(--monitor-slope-side) calc(var(--monitor-recess-depth) * 1.5),',
    );
    expect(recessDeclarations).toContain('var(--monitor-slope-bottom)');
    expect(recessDeclarations).not.toContain('border-color');
    expect(recessDeclarations).toContain('border-radius: var(--monitor-recess-radius);');
    expect(wideRules).toContain('--monitor-recess-radius: 28px;');
    expect(wideRules).toContain('--monitor-recess-depth: 16px;');
    expect(lightDeclarations).toContain('--monitor-slope-top:');
    expect(lightDeclarations).toContain('--monitor-slope-bottom:');
  });

  test('centres the badge and the controls in the chin under the bezel', () => {
    const { container } = renderMonitor();
    const chin = container.querySelector('.monitor-chin');
    const chinRule = monitorStylesheet.slice(monitorStylesheet.indexOf('.monitor-chin {'));

    expect(chin).toContainElement(screen.getByText('AVP-2026'));
    expect(chin?.querySelector('.monitor-chin-controls')).toContainElement(
      screen.getByRole('button', { name: 'Power off' }),
    );
    expect(chinRule.slice(0, chinRule.indexOf('}'))).toContain(
      'height: calc(var(--monitor-chin-height) - var(--monitor-recess-depth));',
    );
    expect(chinRule.slice(0, chinRule.indexOf('}'))).toContain('align-items: center;');
  });
});
