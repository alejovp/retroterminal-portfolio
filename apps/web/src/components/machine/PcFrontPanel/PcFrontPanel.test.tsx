import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PcFrontPanel, type PcFrontPanelProps } from './PcFrontPanel';

const stylesheet = readFileSync(join(import.meta.dir, 'pc-front-panel.css'), 'utf8');

function renderPanel(overrides: Partial<PcFrontPanelProps> = {}) {
  const props: PcFrontPanelProps = {
    computer: 'on',
    resetEnabled: true,
    onPowerPress: () => {},
    onResetPress: () => {},
    ...overrides,
  };

  return render(<PcFrontPanel {...props} />);
}

describe('PcFrontPanel', () => {
  test('exposes PWR and RESET as buttons, the rest stays decorative', () => {
    const { container } = renderPanel();

    expect(screen.getByRole('button', { name: 'Computer power' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(container.querySelector('.pc-lamp-green')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.pc-jacks')).toHaveAttribute('aria-hidden', 'true');
  });

  test('reports the computer as off on the power button', () => {
    renderPanel({ computer: 'off' });

    expect(screen.getByRole('button', { name: 'Computer power' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('calls back on PWR and RESET clicks', async () => {
    const onPowerPress = mock(() => {});
    const onResetPress = mock(() => {});
    const { user } = renderPanel({ onPowerPress, onResetPress });

    await user.click(screen.getByRole('button', { name: 'Computer power' }));
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(onPowerPress).toHaveBeenCalledTimes(1);
    expect(onResetPress).toHaveBeenCalledTimes(1);
  });

  test('marks RESET unavailable but keeps it focusable when it cannot reset', async () => {
    const onResetPress = mock(() => {});
    const { user } = renderPanel({ resetEnabled: false, onResetPress });
    const resetButton = screen.getByRole('button', { name: 'Reset' });

    expect(resetButton).toHaveAttribute('aria-disabled', 'true');
    expect(resetButton).not.toBeDisabled();

    await user.click(resetButton);

    expect(resetButton).toHaveFocus();
    expect(onResetPress).not.toHaveBeenCalled();
  });

  test('lights the power lamp only while the computer is on', () => {
    const { container, rerender } = renderPanel();

    expect(container.querySelector('.pc-controls')).toHaveAttribute('data-power', 'on');

    rerender(
      <PcFrontPanel
        computer="off"
        resetEnabled={false}
        onPowerPress={() => {}}
        onResetPress={() => {}}
      />,
    );

    expect(container.querySelector('.pc-controls')).toHaveAttribute('data-power', 'off');
    expect(stylesheet).toContain('.pc-controls[data-power="off"] .pc-lamp-green');
  });

  test('sinks the keys while pressed', () => {
    const activeRule = stylesheet.match(/\.pc-power-button:active[^{]*\{([^}]*)\}/)?.[1] ?? '';

    expect(activeRule).toContain('var(--chassis-key-pressed-shadow)');
    expect(stylesheet).toContain('.pc-button:not([aria-disabled="true"]):active');
  });

  test('lines up PWR and RESET in one row on the left, power light beside PWR', () => {
    const { container } = renderPanel();
    const controls = container.querySelector('.pc-controls');
    const switches = container.querySelector('.pc-switches');
    const powerGroup = container.querySelector('.pc-power-group');

    expect(controls?.firstElementChild).toBe(switches);
    expect(switches?.firstElementChild).toBe(powerGroup);
    expect(powerGroup?.firstElementChild).toHaveClass('pc-lamp-green');
    expect(powerGroup?.querySelector('.pc-power-button')).not.toBeNull();
    expect(switches).toHaveTextContent('PWRRESET');
  });

  test('puts the two audio jacks at the right end of the controls', () => {
    const { container } = renderPanel();
    const jacks = container.querySelector('.pc-jacks');

    expect(container.querySelector('.pc-controls')?.lastElementChild).toBe(jacks);
    expect(jacks?.querySelectorAll('.pc-jack')).toHaveLength(2);
    expect(jacks).toHaveTextContent('PHONES');
    expect(jacks).toHaveTextContent('MIC');
  });

  test('centres every button, light and jack on the PWR button height', () => {
    expect(stylesheet).toContain('height: var(--pc-key-height);');
    expect(stylesheet).toContain('grid-template-rows: var(--pc-key-height) auto;');
  });

  test('styles every label with the shared chassis label', () => {
    renderPanel();

    for (const label of ['PWR', 'RESET', 'PHONES', 'MIC']) {
      expect(screen.getByText(label)).toHaveClass('chassis-label');
    }
  });
});
