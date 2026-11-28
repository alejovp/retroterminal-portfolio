import { render, screen } from '@tests/test-utils';
import { afterEach, describe, expect, test } from 'bun:test';
import { CollapseIcon } from '@/components/shared/icons/CollapseIcon';
import { ExpandIcon } from '@/components/shared/icons/ExpandIcon';
import { fullViewStorageKey } from './full-view';
import { FullViewSwitch } from './FullViewSwitch';

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-full-view');
});

describe('FullViewSwitch', () => {
  test('starts off and marks the page', () => {
    render(<FullViewSwitch />);

    expect(screen.getByRole('button', { name: 'Full view' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(document.documentElement).toHaveAttribute('data-full-view', 'off');
  });

  test('turns the full view on and remembers it', async () => {
    const { user } = render(<FullViewSwitch />);

    await user.click(screen.getByRole('button', { name: 'Full view' }));

    expect(screen.getByRole('button', { name: 'Full view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-full-view', 'on');
    expect(window.localStorage.getItem(fullViewStorageKey)).toBe('on');
  });

  test('starts on when on was saved', () => {
    window.localStorage.setItem(fullViewStorageKey, 'on');

    render(<FullViewSwitch />);

    expect(screen.getByRole('button', { name: 'Full view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-full-view', 'on');
  });

  test('turns it back off', async () => {
    window.localStorage.setItem(fullViewStorageKey, 'on');

    const { user } = render(<FullViewSwitch />);

    await user.click(screen.getByRole('button', { name: 'Full view' }));

    expect(document.documentElement).toHaveAttribute('data-full-view', 'off');
    expect(window.localStorage.getItem(fullViewStorageKey)).toBe('off');
  });

  test('shows the expand icon when off and the collapse icon when on', async () => {
    const { user } = render(<FullViewSwitch />);
    const button = screen.getByRole('button', { name: 'Full view' });
    const expandMarkup = render(<ExpandIcon size="sm" />).container.innerHTML;
    const collapseMarkup = render(<CollapseIcon size="sm" />).container.innerHTML;

    expect(button.innerHTML).toBe(expandMarkup);

    await user.click(button);

    expect(button.innerHTML).toBe(collapseMarkup);
  });
});
