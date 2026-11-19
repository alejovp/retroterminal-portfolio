import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PcFrontPanel } from './PcFrontPanel';

const stylesheet = readFileSync(join(import.meta.dir, 'pc-front-panel.css'), 'utf8');

describe('PcFrontPanel', () => {
  test('is decorative', () => {
    const { container } = render(<PcFrontPanel />);

    expect(container.querySelector('.pc-controls')).toHaveAttribute('aria-hidden', 'true');
  });

  test('lines up PWR and RESET in one row on the left, power light beside PWR', () => {
    const { container } = render(<PcFrontPanel />);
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
    const { container } = render(<PcFrontPanel />);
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
    render(<PcFrontPanel />);

    for (const label of ['PWR', 'RESET', 'PHONES', 'MIC']) {
      expect(screen.getByText(label)).toHaveClass('chassis-label');
    }
  });
});
