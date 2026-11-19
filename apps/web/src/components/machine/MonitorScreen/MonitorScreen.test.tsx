import {
  createTestQueryClient,
  render,
  screen,
  stubFetch,
  stubReducedMotion,
  waitFor,
} from '@tests/test-utils';
import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MonitorScreen, type MonitorScreenProps } from './MonitorScreen';

const stylesheet = readFileSync(join(import.meta.dir, 'monitor-screen.css'), 'utf8');

function renderScreen(overrides: Partial<MonitorScreenProps> = {}) {
  const props: MonitorScreenProps = {
    power: 'on',
    program: 'portfolio',
    bootKind: 'cold',
    computer: 'on',
    dosStart: 'disk-error',
    diskInserted: true,
    dosFocusSignal: 0,
    onPowerAnimationFinished: () => {},
    onBootFinished: () => {},
    onDriveRead: () => {},
    onBootPortfolio: () => {},
    children: <p>Page content</p>,
    ...overrides,
  };

  return render(<MonitorScreen {...props} />);
}

beforeEach(() => {
  stubReducedMotion(false);
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('MonitorScreen', () => {
  test('shows the page while the portfolio runs', () => {
    renderScreen();

    expect(screen.getByText('Page content').closest('[data-screen-content]')).not.toHaveAttribute(
      'inert',
    );
    expect(screen.queryByRole('textbox', { name: 'DOS command' })).toBeNull();
  });

  test('shows the DOS screen and hides the page while the program is dos', () => {
    renderScreen({ program: 'dos' });

    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
    expect(screen.getByText('Page content').closest('[data-screen-content]')).toHaveAttribute(
      'inert',
    );
  });

  test('shows NO SIGNAL and hides the page while the computer is off', () => {
    const { container } = renderScreen({ computer: 'off' });

    expect(screen.getByRole('status')).toHaveTextContent('NO SIGNAL');
    expect(screen.getByText('Page content').closest('[data-screen-content]')).toHaveAttribute(
      'inert',
    );
    expect(container.querySelector('canvas')).toBeNull();
  });

  test('hides the page at once, so transition-all children cannot linger over NO SIGNAL', () => {
    const hiddenRule =
      stylesheet.match(/\[data-screen-content\]\.screen-content-hidden \{([^}]*)\}/)?.[1] ?? '';

    expect(hiddenRule).toContain('visibility: hidden;');
    expect(hiddenRule).toContain('opacity: 0;');
    expect(hiddenRule).toContain('animation: none;');
  });

  test('hides the DOS screen while the computer is off', () => {
    renderScreen({ computer: 'off', program: 'dos' });

    expect(screen.queryByRole('textbox', { name: 'DOS command' })).toBeNull();
  });

  test('shows no NO SIGNAL box while the monitor is off', () => {
    renderScreen({ computer: 'off', power: 'off' });

    expect(screen.queryByText('NO SIGNAL')).toBeNull();
  });

  test('shows no NO SIGNAL box while the computer is on', () => {
    renderScreen();

    expect(screen.queryByText('NO SIGNAL')).toBeNull();
  });

  test('passes the disk to the boot screen', async () => {
    const onBootFinished = mock(() => {});
    const queryClient = createTestQueryClient();

    queryClient.setQueryData(queryKeys.health, true);
    render(
      <MonitorScreen
        power="booting"
        program="dos"
        bootKind="warm"
        computer="on"
        dosStart="prompt"
        diskInserted={false}
        dosFocusSignal={0}
        onPowerAnimationFinished={() => {}}
        onBootFinished={onBootFinished}
        onDriveRead={() => {}}
        onBootPortfolio={() => {}}
      >
        <p>Page content</p>
      </MonitorScreen>,
      { queryClient },
    );

    await waitFor(() => expect(onBootFinished).toHaveBeenCalledTimes(1), { timeout: 4000 });

    expect(screen.getByText('ARCHIVE SERVICE .... OK')).toBeInTheDocument();
    expect(screen.queryByText('BOOTING PORTFOLIO_')).toBeNull();
  });

  test('hides the whole picture with opacity while off, so child transitions cannot show through', () => {
    const offRule =
      stylesheet.match(/\[data-power="off"\] \.screen-picture \{([^}]*)\}/)?.[1] ?? '';

    expect(offRule).toContain('visibility: hidden;');
    expect(offRule).toContain('opacity: 0;');
  });

  test('sets the screen glass into the bezel, shaded at the top by the slope above it', () => {
    const { container } = renderScreen();
    const rimRule = stylesheet.match(/\.screen-glass-rim \{([^}]*)\}/)?.[1] ?? '';

    expect(container.querySelector('.screen-glass-rim')).not.toBeNull();
    expect(rimRule).toContain('pointer-events: none;');
    expect(rimRule).toContain('border-radius: inherit;');
    expect(rimRule).toContain('inset 0 12px 14px -8px rgba(0, 0, 0, 0.6)');
    expect(rimRule).not.toContain('inset 0 1px 0 rgba(255, 255, 255, 0.16)');
    expect(rimRule).toContain('inset 0 0 28px rgba(0, 0, 0, 0.55)');
  });

  test('runs the power-on flash only on a cold boot, so a warm boot shows just the BIOS screen', () => {
    const { container } = renderScreen({ power: 'booting', bootKind: 'warm' });
    const bootingSelectors = stylesheet.match(/\[data-power="booting"\][^,{]*/g) ?? [];

    expect(container.querySelector('[data-power]')).toHaveAttribute('data-boot', 'warm');
    expect(bootingSelectors.length).toBeGreaterThan(0);

    for (const selector of bootingSelectors) {
      expect(selector).toContain(':not([data-boot="warm"])');
    }
  });

  test('draws the screen border and its rounded corners from the monitor variables', () => {
    const { container } = renderScreen();

    expect(container.querySelector('[data-power]')).toHaveClass('monitor-aperture');
    expect(stylesheet).toContain('border-color: var(--monitor-aperture-border);');
    expect(stylesheet).toContain('border-radius: var(--monitor-screen-radius);');
  });

  test('shapes the glass like a CRT tube, sides slightly bulging, and clips every glass layer to it', () => {
    const { container } = renderScreen();
    const shape = container.querySelector('clipPath#monitor-glass-shape');
    const clipRule = stylesheet.slice(
      stylesheet.indexOf('.monitor-aperture,\n.screen-picture,\n.screen-glass {'),
    );

    expect(shape).toHaveAttribute('clipPathUnits', 'objectBoundingBox');
    expect(shape?.querySelector('path')?.getAttribute('d')).toMatch(/^M .+ Z$/);
    expect(container.querySelector('.screen-glass .scanline')).not.toBeNull();
    expect(clipRule.slice(0, clipRule.indexOf('}'))).toContain(
      'clip-path: url("#monitor-glass-shape");',
    );
    expect(stylesheet).toContain('border: var(--monitor-glass-rim-width) solid;');
  });
});
