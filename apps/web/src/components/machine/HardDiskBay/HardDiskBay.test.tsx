import { render } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HardDiskBay } from './HardDiskBay';

const stylesheet = readFileSync(join(import.meta.dir, 'hard-disk-bay.css'), 'utf8');

describe('HardDiskBay', () => {
  test('is decorative, with its amber activity light, grille and capacity', () => {
    const { container } = render(<HardDiskBay busy={false} />);
    const bay = container.querySelector('.pc-hard-disk');

    expect(bay).toHaveAttribute('aria-hidden', 'true');
    expect(bay?.querySelector('.pc-lamp-amber')).not.toBeNull();
    expect(bay).toHaveTextContent('HARD DISK');
    expect(bay).toHaveTextContent('40 MB');
  });

  test('marks itself busy, and blinks its light only under no-preference', () => {
    const { container, rerender } = render(<HardDiskBay busy={false} />);

    expect(container.querySelector('.pc-hard-disk')).not.toHaveAttribute('data-busy');

    rerender(<HardDiskBay busy />);

    expect(container.querySelector('.pc-hard-disk')).toHaveAttribute('data-busy');

    const motionBlock = stylesheet.slice(
      stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)'),
    );

    expect(motionBlock).toContain('.pc-hard-disk[data-busy] .pc-lamp-amber {');
  });
});
