import { act, render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDriveActivity } from '@/components/machine/Chassis/drive-activity';
import { PcChassis, type PcChassisProps } from './PcChassis';

function caseProps(overrides: Partial<PcChassisProps> = {}): PcChassisProps {
  return {
    diskInserted: true,
    driveActivity: createDriveActivity(60_000),
    hardDiskBusy: false,
    driveClickable: true,
    computer: 'on',
    resetEnabled: true,
    onDriveClick: () => {},
    onComputerPowerPress: () => {},
    onResetPress: () => {},
    ...overrides,
  };
}

const machineDirectory = join(import.meta.dir, '..');
const stylesheet = readFileSync(join(import.meta.dir, 'pc-chassis.css'), 'utf8');
const caseStylesheets = [
  'PcChassis/pc-chassis.css',
  'PcFrontPanel/pc-front-panel.css',
  'HardDiskBay/hard-disk-bay.css',
  'FloppyDrive/floppy-drive.css',
].map((path) => readFileSync(join(machineDirectory, path), 'utf8'));
const driveStylesheet = readFileSync(
  join(machineDirectory, 'FloppyDrive', 'floppy-drive.css'),
  'utf8',
);

describe('PcChassis', () => {
  test('exposes the case as a named landmark', () => {
    render(<PcChassis {...caseProps()} />);

    expect(screen.getByRole('complementary', { name: 'PC case' })).toBeInTheDocument();
  });

  test('wires the front panel buttons to the computer power and reset', async () => {
    const onComputerPowerPress = mock(() => {});
    const onResetPress = mock(() => {});
    const { user } = render(
      <PcChassis {...caseProps({ computer: 'off', onComputerPowerPress, onResetPress })} />,
    );

    expect(screen.getByRole('button', { name: 'Computer power' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(screen.getByRole('button', { name: 'Computer power' }));
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(onComputerPowerPress).toHaveBeenCalledTimes(1);
    expect(onResetPress).toHaveBeenCalledTimes(1);
  });

  test('turns drive A and the hard disk lights dark while the computer is off', () => {
    const { container, rerender } = render(<PcChassis {...caseProps()} />);

    expect(container.querySelector('.pc-chassis')).toHaveAttribute('data-computer', 'on');

    rerender(<PcChassis {...caseProps({ computer: 'off' })} />);

    expect(container.querySelector('.pc-chassis')).toHaveAttribute('data-computer', 'off');
    expect(stylesheet).toContain('.pc-chassis[data-computer="off"] .pc-drive .pc-drive-led');
    expect(stylesheet).toContain('.pc-chassis[data-computer="off"] .pc-hard-disk .pc-lamp-amber');
  });

  test('builds the front from the panel, the hard disk bay, drive A, drive B and the grille', () => {
    const { container } = render(<PcChassis {...caseProps()} />);
    const cage = container.querySelector('.pc-drive-cage');

    expect(container.querySelector('.pc-controls')).not.toBeNull();
    expect(cage?.children).toHaveLength(3);
    expect(cage?.children[0]).toHaveClass('pc-hard-disk');
    expect(cage?.children[1]).toHaveClass('pc-drive-a');
    expect(cage?.children[2]).toHaveClass('pc-drive-b');
    expect(container.querySelector('.pc-ventilation')).not.toBeNull();
  });

  test('calls onDriveClick from drive A', async () => {
    const onDriveClick = mock(() => {});
    const { user } = render(<PcChassis {...caseProps({ onDriveClick })} />);

    await user.click(screen.getByRole('button', { name: /portfolio disk/ }));

    expect(onDriveClick).toHaveBeenCalledTimes(1);
  });

  test("disables drive A when it can't be clicked", () => {
    render(<PcChassis {...caseProps({ driveClickable: false })} />);

    expect(screen.getByRole('button', { name: /portfolio disk/ })).toBeDisabled();
  });

  test('lights drive A from the drive activity and the hard disk bay from hardDiskBusy', () => {
    const driveActivity = createDriveActivity(60_000);
    const { container, rerender } = render(<PcChassis {...caseProps({ driveActivity })} />);
    const hardDisk = container.querySelector('.pc-hard-disk');

    expect(screen.getByRole('button', { name: /portfolio disk/ })).toHaveAttribute(
      'data-disk',
      'in',
    );
    expect(screen.getByRole('button', { name: /portfolio disk/ })).not.toHaveAttribute('data-busy');
    expect(hardDisk).not.toHaveAttribute('data-busy');

    act(() => driveActivity.flash());
    rerender(
      <PcChassis {...caseProps({ driveActivity, diskInserted: false, hardDiskBusy: true })} />,
    );

    expect(screen.getByRole('button', { name: /portfolio disk/ })).toHaveAttribute(
      'data-disk',
      'out',
    );
    expect(screen.getByRole('button', { name: /portfolio disk/ })).toHaveAttribute('data-busy');
    expect(hardDisk).toHaveAttribute('data-busy');

    driveActivity.dispose();
  });

  test('hides everything but PWR, RESET, drive A and the theme switch from assistive tech', () => {
    const { container } = render(<PcChassis {...caseProps()} />);

    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getAllByRole('switch')).toHaveLength(1);

    for (const selector of ['.pc-lamp-green', '.pc-jacks', '.pc-hard-disk', '.pc-drive-b']) {
      const element = container.querySelector(selector);

      expect(element).not.toBeNull();
      expect(element?.closest('[aria-hidden="true"]')).not.toBeNull();
    }

    expect(
      screen.getByRole('button', { name: /portfolio disk/ }).closest('[aria-hidden="true"]'),
    ).toBeNull();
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
    const { container, rerender } = render(<PcChassis {...caseProps()} />);

    expect(container.querySelector('.pc-chassis')).not.toHaveAttribute('data-always-visible');
    expect(stylesheet).toMatch(/\.pc-chassis\[data-always-visible\] \{\s*display: flex;/);

    rerender(<PcChassis {...caseProps({ alwaysVisible: true })} />);

    expect(container.querySelector('.pc-chassis')).toHaveAttribute('data-always-visible');
  });

  test('moves only under no-preference, in every case stylesheet', () => {
    const motionDeclaration = /^\s*(transition|animation)[\w-]*:/m;

    for (const caseStylesheet of caseStylesheets) {
      let motionStart = caseStylesheet.indexOf('@media (prefers-reduced-motion: no-preference)');

      if (motionStart === -1) {
        motionStart = caseStylesheet.length;
      }

      expect(caseStylesheet.slice(0, motionStart)).not.toMatch(motionDeclaration);
    }

    expect(driveStylesheet).toContain('@media (prefers-reduced-motion: no-preference)');
  });

  test('sizes every light from the case root, so the hard disk bay light is drawn too', () => {
    const caseRule = stylesheet.slice(stylesheet.indexOf('.pc-chassis {'));
    const caseDeclarations = caseRule.slice(0, caseRule.indexOf('}'));

    expect(caseDeclarations).toContain('--pc-lamp-size: 6px;');
    expect(caseDeclarations).toContain('--pc-key-height: 26px;');
  });

  test('keeps the only disk activity light on the hard disk bay', () => {
    const { container } = render(<PcChassis {...caseProps()} />);

    expect(screen.queryByText('HDD')).toBeNull();
    expect(container.querySelectorAll('.pc-controls .pc-lamp')).toHaveLength(1);
    expect(container.querySelector('.pc-hard-disk .pc-lamp-amber')).not.toBeNull();
  });

  test('has no TURBO button and leaves the AVP-2026 badge to the monitor', () => {
    render(<PcChassis {...caseProps()} />);

    expect(screen.queryByText('TURBO')).toBeNull();
    expect(screen.queryByText('AVP-2026')).toBeNull();
  });

  test('puts the chassis theme switch in the ventilation grille', () => {
    const { container } = render(<PcChassis {...caseProps()} />);
    const themeSwitch = screen.getByRole('switch', { name: 'Light chassis' });

    expect(container.querySelector('.pc-ventilation')).toContainElement(themeSwitch);
    expect(themeSwitch.closest('[aria-hidden="true"]')).toBeNull();
    expect(stylesheet).toContain('.pc-ventilation > .chassis-theme-switch {');
  });

  test('keeps the original dark colours as the default variables and beige under the light theme', () => {
    const darkRule = stylesheet.slice(stylesheet.indexOf('.pc-chassis {'));
    const darkDeclarations = darkRule.slice(0, darkRule.indexOf('\n}'));
    const lightRule = stylesheet.slice(
      stylesheet.indexOf(':root[data-chassis-theme="light"] .pc-chassis {'),
    );
    const lightDeclarations = lightRule.slice(0, lightRule.indexOf('\n}'));

    expect(darkDeclarations).toContain('--pc-power-face: var(--chassis-key-face);');
    expect(darkDeclarations).toContain(
      '--pc-lever-face: linear-gradient(#303030, #1c1c1c 60%, #141414);',
    );
    expect(lightDeclarations).toContain('--pc-plate: var(--plastic);');
    expect(lightDeclarations).toContain('--pc-bezel: #cdc6b2;');
  });

  test('draws the floppy finger pocket and lever in beige under the light theme', () => {
    const lightRule = stylesheet.slice(
      stylesheet.indexOf(':root[data-chassis-theme="light"] .pc-chassis {'),
    );
    const lightDeclarations = lightRule.slice(0, lightRule.indexOf('\n}'));

    expect(lightDeclarations).toMatch(
      /--pc-pocket-face: linear-gradient\(\s*var\(--plastic-deep\)/,
    );
    expect(lightDeclarations).toMatch(
      /--pc-lever-face: linear-gradient\(\s*var\(--plastic-light\)/,
    );
    expect(stylesheet.match(/--pc-pocket-inner-face:/g)).toHaveLength(2);
    expect(driveStylesheet).toContain('    var(--pc-pocket-face);');
    expect(driveStylesheet).toContain('background: var(--pc-lever-face);');
  });

  test('draws the ventilation grille with vertical slats in both themes', () => {
    const grilles = stylesheet.match(/--pc-grille: repeating-linear-gradient\(\s*90deg/g) ?? [];

    expect(grilles).toHaveLength(2);
  });

  test('sets the drive pocket, lever and seam positions as case variables', () => {
    expect(stylesheet).toContain('--pc-pocket-left: 30%;');
    expect(stylesheet).toContain('--pc-lever-closed-lift: -32%;');
    expect(stylesheet).toContain('--pc-pocket-seam-top: 64%;');
    expect(stylesheet).toContain('--pc-pocket-deep-seam-top: 62.5%;');
  });

  test('takes the shared flat-front shape with curved-back sides', () => {
    const caseRule = stylesheet.slice(stylesheet.indexOf('.pc-chassis {'));
    const caseDeclarations = caseRule.slice(0, caseRule.indexOf('\n}'));

    expect(caseDeclarations).toContain('border-radius: var(--chassis-radius);');
    expect(stylesheet).not.toContain(
      '::after {\n  content: "";\n  position: absolute;\n  inset: 0;',
    );
  });
});
