import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PcChassis } from './PcChassis';

const defaultProps = {
  diskInserted: true,
  driveBusy: false,
  hardDiskBusy: false,
  driveClickable: true,
  onDriveClick: () => {},
};

const stylesheet = readFileSync(join(import.meta.dir, 'pc-chassis.css'), 'utf8');

describe('PcChassis', () => {
  test('names drive A by what it does', () => {
    const { rerender } = render(
      <PcChassis
        {...defaultProps}
        diskInserted
      />,
    );

    expect(screen.getByRole('button', { name: 'Eject portfolio disk' })).toBeInTheDocument();

    rerender(
      <PcChassis
        {...defaultProps}
        diskInserted={false}
      />,
    );

    expect(screen.getByRole('button', { name: 'Insert portfolio disk' })).toBeInTheDocument();
  });

  test('exposes the case as a named landmark', () => {
    render(<PcChassis {...defaultProps} />);

    expect(screen.getByRole('complementary', { name: 'PC case' })).toBeInTheDocument();
  });

  test('calls onDriveClick', async () => {
    const onDriveClick = mock(() => {});
    const { user } = render(
      <PcChassis
        {...defaultProps}
        onDriveClick={onDriveClick}
      />,
    );

    await user.click(screen.getByRole('button'));

    expect(onDriveClick).toHaveBeenCalledTimes(1);
  });

  test("disables the drive when it can't be clicked", () => {
    render(
      <PcChassis
        {...defaultProps}
        driveClickable={false}
      />,
    );

    expect(screen.getByRole('button')).toBeDisabled();
  });

  test('shows the state in data attributes', () => {
    const { container, rerender } = render(<PcChassis {...defaultProps} />);
    const hardDisk = container.querySelector('.pc-hard-disk');

    expect(screen.getByRole('button')).toHaveAttribute('data-disk', 'in');
    expect(screen.getByRole('button')).not.toHaveAttribute('data-busy');
    expect(hardDisk).not.toHaveAttribute('data-busy');

    rerender(
      <PcChassis
        {...defaultProps}
        diskInserted={false}
        driveBusy
        hardDiskBusy
      />,
    );

    expect(screen.getByRole('button')).toHaveAttribute('data-disk', 'out');
    expect(screen.getByRole('button')).toHaveAttribute('data-busy');
    expect(hardDisk).toHaveAttribute('data-busy');
  });

  test('hides everything but drive A from assistive tech', () => {
    const { container } = render(<PcChassis {...defaultProps} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);

    for (const selector of ['.pc-controls', '.pc-hard-disk', '.pc-drive-b', '.pc-ventilation']) {
      const element = container.querySelector(selector);

      expect(element).not.toBeNull();
      expect(element?.closest('[aria-hidden="true"]')).not.toBeNull();
    }

    expect(screen.getByRole('button').closest('[aria-hidden="true"]')).toBeNull();
  });

  test('shows only on wide, tall windows', () => {
    const baseRule = stylesheet.slice(stylesheet.indexOf('.pc-chassis {'));

    expect(stylesheet).toContain('@media (min-width: 1440px) and (min-height: 680px)');
    expect(baseRule.slice(0, baseRule.indexOf('}'))).toContain('display: none;');

    const mediaBlock = stylesheet.slice(stylesheet.indexOf('@media (min-width: 1440px)'));
    const mediaRule = mediaBlock.slice(mediaBlock.indexOf('.pc-chassis {'));

    expect(mediaRule.slice(0, mediaRule.indexOf('}'))).toContain('display: flex;');
  });

  test('can be forced visible for stories without the media query', () => {
    const { container, rerender } = render(<PcChassis {...defaultProps} />);

    expect(container.querySelector('.pc-chassis')).not.toHaveAttribute('data-always-visible');
    expect(stylesheet).toMatch(/\.pc-chassis\[data-always-visible\] \{\s*display: flex;/);

    rerender(
      <PcChassis
        {...defaultProps}
        alwaysVisible
      />,
    );

    expect(container.querySelector('.pc-chassis')).toHaveAttribute('data-always-visible');
  });

  test('moves only under no-preference', () => {
    const motionStart = stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)');
    const motionDeclaration = /^\s*(transition|animation)[\w-]*:/m;

    expect(motionStart).toBeGreaterThan(-1);
    expect(stylesheet.slice(0, motionStart)).not.toMatch(motionDeclaration);
    expect(stylesheet.slice(motionStart)).toMatch(motionDeclaration);
  });
  test('keeps the drive light on while the disk is in', () => {
    const inRule = stylesheet.slice(
      stylesheet.indexOf('.pc-drive[data-disk="in"] .pc-drive-led {'),
    );

    expect(inRule.slice(0, inRule.indexOf('}'))).toContain('background: #c41a0e;');
  });

  test('lines up PWR and RESET in one row on the left, power light beside PWR', () => {
    const { container } = render(<PcChassis {...defaultProps} />);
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
    const { container } = render(<PcChassis {...defaultProps} />);
    const jacks = container.querySelector('.pc-jacks');

    expect(container.querySelector('.pc-controls')?.lastElementChild).toBe(jacks);
    expect(jacks?.querySelectorAll('.pc-jack')).toHaveLength(2);
    expect(jacks).toHaveTextContent('PHONES');
    expect(jacks).toHaveTextContent('MIC');
  });

  test('centres every button, light and jack on the PWR button height', () => {
    expect(stylesheet).toContain('--pc-key-height: 26px;');
    expect(stylesheet).toContain('height: var(--pc-key-height);');
    expect(stylesheet).toContain('grid-template-rows: var(--pc-key-height) auto;');
  });

  test('keeps the only disk activity light on the hard disk bay', () => {
    const { container } = render(<PcChassis {...defaultProps} />);

    expect(screen.queryByText('HDD')).toBeNull();
    expect(container.querySelectorAll('.pc-controls .pc-lamp')).toHaveLength(1);
    expect(container.querySelector('.pc-hard-disk .pc-lamp-amber')).not.toBeNull();
  });

  test('sizes every light from the case root, so the hard disk bay light is drawn too', () => {
    const caseRule = stylesheet.slice(stylesheet.indexOf('.pc-chassis {'));
    const caseDeclarations = caseRule.slice(0, caseRule.indexOf('}'));

    expect(caseDeclarations).toContain('--pc-lamp-size: 6px;');
    expect(caseDeclarations).toContain('--pc-key-height: 26px;');
  });

  test('has no TURBO button and leaves the AVP-2026 badge to the monitor', () => {
    render(<PcChassis {...defaultProps} />);

    expect(screen.queryByText('TURBO')).toBeNull();
    expect(screen.queryByText('AVP-2026')).toBeNull();
  });

  test('styles every case label with the shared chassis label', () => {
    render(<PcChassis {...defaultProps} />);

    for (const label of ['PWR', 'RESET', 'PHONES', 'MIC']) {
      expect(screen.getByText(label)).toHaveClass('chassis-label');
    }
  });
});
