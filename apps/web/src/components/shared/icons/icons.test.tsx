import { render } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { BulbIcon } from './BulbIcon';
import { ChatIcon } from './ChatIcon';
import { CodeIcon } from './CodeIcon';
import { CollapseIcon } from './CollapseIcon';
import { ExpandIcon } from './ExpandIcon';
import { FolderIcon } from './FolderIcon';

describe.each([
  ['FolderIcon', FolderIcon],
  ['ChatIcon', ChatIcon],
  ['CodeIcon', CodeIcon],
  ['BulbIcon', BulbIcon],
  ['ExpandIcon', ExpandIcon],
  ['CollapseIcon', CollapseIcon],
])('%s', (_name, Icon) => {
  test('is a decorative pixel svg in the current colour', () => {
    const { container } = render(<Icon />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('fill', 'currentColor');
    expect(svg).toHaveAttribute('viewBox', '0 0 16 16');
    expect(svg?.children.length).toBeGreaterThan(0);

    for (const child of Array.from(svg?.children ?? [])) {
      expect(child.tagName.toLowerCase()).toBe('rect');
    }
  });

  test('follows the text size when no size is given', () => {
    const { container } = render(<Icon />);
    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('width', '1em');
    expect(svg).not.toHaveAttribute('class');
  });

  test.each([
    ['sm', 'text-base'],
    ['md', 'text-2xl'],
    ['lg', 'text-5xl'],
    ['xl', 'text-8xl'],
  ] as const)('takes the %s size', (size, sizeClassName) => {
    const { container } = render(<Icon size={size} />);

    expect(container.querySelector('svg')).toHaveClass(sizeClassName);
  });
});
