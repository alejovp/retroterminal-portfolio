import { render, screen, stubFetch, stubReducedMotion } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MonitorChassis, type MonitorChassisProps } from './MonitorChassis';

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
  test('shows the DOS screen and hides the page while the program is dos', () => {
    renderMonitor({ program: 'dos' });

    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
    expect(screen.getByText('Page content').closest('[data-screen-content]')).toHaveAttribute(
      'inert',
    );
  });

  test('hides the whole picture with opacity while off, so child transitions cannot show through', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');
    const offRule =
      stylesheet.match(/\[data-power="off"\] \.screen-picture \{([^}]*)\}/)?.[1] ?? '';

    expect(offRule).toContain('visibility: hidden;');
    expect(offRule).toContain('opacity: 0;');
  });

  test('sets the screen glass into the bezel with a lit rim and an inner shadow', () => {
    const { container } = renderMonitor();
    const stylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');
    const rimRule = stylesheet.match(/\.screen-glass-rim \{([^}]*)\}/)?.[1] ?? '';

    expect(container.querySelector('.screen-glass-rim')).not.toBeNull();
    expect(rimRule).toContain('pointer-events: none;');
    expect(rimRule).toContain('border-radius: inherit;');
    expect(rimRule).toContain('inset 0 1px 0 rgba(255, 255, 255, 0.16)');
    expect(rimRule).toContain('inset 0 0 28px rgba(0, 0, 0, 0.55)');
  });

  test('runs the power-on flash only on a cold boot, so a warm boot shows just the BIOS screen', () => {
    const { container } = renderMonitor({ power: 'booting', bootKind: 'warm' });
    const stylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');
    const bootingSelectors = stylesheet.match(/\[data-power="booting"\][^,{]*/g) ?? [];

    expect(container.querySelector('[data-power]')).toHaveAttribute('data-boot', 'warm');
    expect(bootingSelectors.length).toBeGreaterThan(0);

    for (const selector of bootingSelectors) {
      expect(selector).toContain(':not([data-boot="warm"])');
    }
  });
});
