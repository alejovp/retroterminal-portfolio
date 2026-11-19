import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FloppyDrive } from './FloppyDrive';

const stylesheet = readFileSync(join(import.meta.dir, 'floppy-drive.css'), 'utf8');

function ruleBody(selector: string): string {
  const rule = stylesheet.slice(stylesheet.indexOf(`${selector} {`));

  return rule.slice(0, rule.indexOf('}'));
}

describe('FloppyDrive', () => {
  test('is a named button when it can be clicked, and calls onClick', async () => {
    const onClick = mock(() => {});
    const { user } = render(
      <FloppyDrive
        drive="a"
        diskState="in"
        label="Eject portfolio disk"
        onClick={onClick}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Eject portfolio disk' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('is disabled when it cannot be clicked', () => {
    render(
      <FloppyDrive
        drive="a"
        diskState="in"
        label="Eject portfolio disk"
        clickable={false}
        onClick={() => {}}
      />,
    );

    expect(screen.getByRole('button')).toBeDisabled();
  });

  test('is a decorative face hidden from assistive tech without onClick', () => {
    const { container } = render(
      <FloppyDrive
        drive="b"
        diskState="empty"
      />,
    );

    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('.pc-drive-b')).toHaveAttribute('aria-hidden', 'true');
  });

  test('draws a disk only when the drive has one, and shows the disk and busy state as data attributes', () => {
    const { container, rerender } = render(
      <FloppyDrive
        drive="b"
        diskState="empty"
      />,
    );

    expect(container.querySelector('.pc-drive-disk')).toBeNull();
    expect(container.querySelector('.pc-drive')).toHaveAttribute('data-disk', 'empty');
    expect(container.querySelector('.pc-drive')).not.toHaveAttribute('data-busy');

    rerender(
      <FloppyDrive
        drive="a"
        diskState="out"
        busy
        label="Insert portfolio disk"
        onClick={() => {}}
      />,
    );

    expect(container.querySelector('.pc-drive-disk')).not.toBeNull();
    expect(screen.getByRole('button')).toHaveAttribute('data-disk', 'out');
    expect(screen.getByRole('button')).toHaveAttribute('data-busy');
  });

  test('draws the drive light as a small rectangle, not a round lamp', () => {
    const lightRule = ruleBody('.pc-drive-led');

    expect(lightRule).toContain('width: 9px;');
    expect(lightRule).toContain('height: 4px;');
    expect(lightRule).toContain('border-radius: 1px;');
    expect(lightRule).not.toContain('border-radius: 50%;');
  });

  test('keeps the drive light on while the disk is in', () => {
    expect(ruleBody('.pc-drive[data-disk="in"] .pc-drive-led')).toContain('background: #c41a0e;');
  });

  test('shows the loaded disk line only after the insert animation, and hides it at once on eject', () => {
    const motionBlock = stylesheet.slice(
      stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)'),
    );

    expect(stylesheet).toContain(
      '.pc-drive[data-disk="in"] .pc-drive-slot::after {\n  opacity: 1;',
    );
    expect(ruleBody('.pc-drive')).toContain('--pc-disk-seated-delay: 0.15s;');
    expect(motionBlock).toContain('transition: opacity 0.05s linear var(--pc-disk-seated-delay);');
    expect(stylesheet).toContain('transition: height 0.4s');
  });

  test('joins a narrower, deeper section of the same height to the right of the finger pocket', () => {
    const deeperDeclarations = ruleBody('.pc-drive-recess::before');

    expect(ruleBody('.pc-drive-recess')).toContain('width: 25%;');
    expect(deeperDeclarations).toContain('left: 100%;');
    expect(deeperDeclarations).toContain('top: 0;');
    expect(deeperDeclarations).toContain('bottom: 0;');
    expect(deeperDeclarations).toContain('width: 40%;');
    expect(deeperDeclarations).toContain('    var(--pc-pocket-inner-face);');
  });

  test('places the pocket and the lever from the same variable, so the lever stays inside it', () => {
    expect(ruleBody('.pc-drive-recess')).toContain('left: var(--pc-pocket-left);');
    expect(ruleBody('.pc-drive-lever')).toContain('left: calc(var(--pc-pocket-left) + 1.5%);');
  });

  test('lifts the closed lever so it hangs inside the pocket', () => {
    expect(ruleBody('.pc-drive-lever')).toContain(
      'transform: translateY(var(--pc-lever-closed-lift)) rotate(90deg);',
    );
  });

  test('redraws the bezel seam higher on each deeper level of the pocket, hiding the face seam behind it', () => {
    expect(ruleBody('.pc-drive-recess')).toContain('z-index: 1;');
    expect(ruleBody('.pc-drive-recess')).toContain('var(--pc-pocket-seam-top)');
    expect(ruleBody('.pc-drive-recess::before')).toContain('var(--pc-pocket-deep-seam-top)');
    expect(ruleBody('.pc-drive-slot')).toContain('z-index: 2;');
  });

  test('turns the lever down only once the disk is in, and lifts it at once on eject', () => {
    const motionBlock = stylesheet.slice(
      stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)'),
    );
    const closingRule = motionBlock.slice(
      motionBlock.indexOf('.pc-drive[data-disk="in"] .pc-drive-lever {'),
    );

    expect(closingRule.slice(0, closingRule.indexOf('}'))).toContain(
      'transition-delay: var(--pc-disk-seated-delay);',
    );
    expect(motionBlock).not.toContain('.pc-drive[data-disk="out"] .pc-drive-lever {');
  });

  test('keeps the loaded disk line short of both ends of the slot', () => {
    expect(ruleBody('.pc-drive')).toContain('--pc-disk-line-inset: 2px;');
    expect(ruleBody('.pc-drive-slot::after')).toContain('left: var(--pc-disk-line-inset);');
    expect(ruleBody('.pc-drive-slot::after')).toContain('right: var(--pc-disk-line-inset);');
  });
});
