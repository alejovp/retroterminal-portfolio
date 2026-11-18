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

    for (const selector of [
      '.pc-controls',
      '.pc-hard-disk',
      '.pc-drive-b',
      '.pc-ventilation',
      '.pc-badge',
    ]) {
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

  test('groups the power light, button and PWR label apart from RESET and TURBO, with every label styled like the monitor PWR', () => {
    const { container } = render(<PcChassis {...defaultProps} />);
    const powerGroup = container.querySelector('.pc-power-group');
    const labelRule = stylesheet.slice(stylesheet.indexOf('.pc-label {'));
    const labelDeclarations = labelRule.slice(0, labelRule.indexOf('}'));

    expect(powerGroup?.firstElementChild).toHaveClass('pc-lamp-green');
    expect(powerGroup?.querySelector('.pc-power-button')).not.toBeNull();
    expect(powerGroup).toHaveTextContent('PWR');
    expect(container.querySelector('.pc-panel-group')).not.toContainElement(
      container.querySelector('.pc-power-button') as HTMLElement,
    );
    expect(container.querySelector('.pc-badge')).toHaveClass('pc-label');
    expect(labelDeclarations).toContain('color: #666;');
    expect(labelDeclarations).toContain('font-size: 10px;');
    expect(labelDeclarations).toContain('letter-spacing: 0.2em;');
  });

  test('has two audio jacks between the power group and the RESET and TURBO buttons', () => {
    const { container } = render(<PcChassis {...defaultProps} />);
    const controls = container.querySelector('.pc-controls');
    const jacks = container.querySelector('.pc-jacks');

    expect(controls?.children[1]).toHaveClass('pc-jacks');
    expect(jacks?.querySelectorAll('.pc-jack')).toHaveLength(2);
    expect(jacks).toHaveTextContent('PHONES');
    expect(jacks).toHaveTextContent('MIC');
  });
});
