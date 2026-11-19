import { render } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { StatusSeparator } from './StatusSeparator';

describe('StatusSeparator', () => {
  test('is a decorative bar', () => {
    const { container } = render(<StatusSeparator />);
    const separator = container.querySelector('span');

    expect(separator?.textContent).toBe('|');
    expect(separator).toHaveAttribute('aria-hidden', 'true');
  });

  test('takes extra classes', () => {
    const { container } = render(<StatusSeparator className="scroll-effects-separator" />);

    expect(container.querySelector('span')).toHaveClass('scroll-effects-separator');
  });
});
