import { render, screen } from '@tests/test-utils';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'bun:test';
import { scrollEffectsStorageKey } from './scroll-effects';
import { ScrollEffectsSwitch } from './ScrollEffectsSwitch';

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-scroll-effects');
});

describe('ScrollEffectsSwitch', () => {
  test('starts on and marks the page', () => {
    render(<ScrollEffectsSwitch />);

    expect(screen.getByRole('button', { name: 'Scroll animations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-scroll-effects', 'on');
    expect(screen.getByRole('button', { name: 'Scroll animations' }).textContent).toBe('SCROLL_FX');
  });

  test('turns the scroll animations off and remembers it', async () => {
    const { user } = render(<ScrollEffectsSwitch />);

    await user.click(screen.getByRole('button', { name: 'Scroll animations' }));

    expect(screen.getByRole('button', { name: 'Scroll animations' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(document.documentElement).toHaveAttribute('data-scroll-effects', 'off');
    expect(window.localStorage.getItem(scrollEffectsStorageKey)).toBe('off');
    expect(screen.getByRole('button', { name: 'Scroll animations' }).textContent).toBe('SCROLL_FX');
  });

  test('starts off when off was saved', () => {
    window.localStorage.setItem(scrollEffectsStorageKey, 'off');

    render(<ScrollEffectsSwitch />);

    expect(screen.getByRole('button', { name: 'Scroll animations' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(document.documentElement).toHaveAttribute('data-scroll-effects', 'off');
  });

  test('turns them back on', async () => {
    window.localStorage.setItem(scrollEffectsStorageKey, 'off');

    const { user } = render(<ScrollEffectsSwitch />);

    await user.click(screen.getByRole('button', { name: 'Scroll animations' }));

    expect(document.documentElement).toHaveAttribute('data-scroll-effects', 'on');
    expect(window.localStorage.getItem(scrollEffectsStorageKey)).toBe('on');
  });

  test('lights the square green when on and leaves it empty when off', async () => {
    const { user } = render(<ScrollEffectsSwitch />);
    const button = screen.getByRole('button', { name: 'Scroll animations' });

    expect(button.querySelector('[data-light="on"]')).not.toBeNull();

    await user.click(button);

    expect(button.querySelector('[data-light="off"]')).not.toBeNull();
  });

  test('is shown only where scroll-driven animations run', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'scroll-effects-switch.css'), 'utf8');
    const supportedBlock = stylesheet.slice(
      stylesheet.lastIndexOf('@supports (animation-timeline: view())'),
    );

    expect(stylesheet).toMatch(/^\.scroll-effects-switch \{\n  display: none;\n\}/m);
    expect(supportedBlock).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(supportedBlock).toMatch(/ {4}\.scroll-effects-switch \{\n {6}display: flex;/);
    expect(stylesheet).toMatch(/^\.scroll-effects-separator \{\n  display: none;\n\}/m);
    expect(supportedBlock).toMatch(/ {4}\.scroll-effects-separator \{\n {6}display: inline;/);
  });
});
