import { render, screen } from '@tests/test-utils';
import { afterEach, describe, expect, test } from 'bun:test';
import { chassisThemeStorageKey } from './chassis-theme';
import { ChassisThemeSwitch } from './ChassisThemeSwitch';

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-chassis-theme');
});

describe('ChassisThemeSwitch', () => {
  test('starts on the dark chassis and marks the page', () => {
    render(<ChassisThemeSwitch />);

    expect(screen.getByRole('switch', { name: 'Light chassis' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(document.documentElement).toHaveAttribute('data-chassis-theme', 'dark');
  });

  test('switches to the light chassis and remembers it', async () => {
    const { user } = render(<ChassisThemeSwitch />);

    await user.click(screen.getByRole('switch', { name: 'Light chassis' }));

    expect(screen.getByRole('switch', { name: 'Light chassis' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-chassis-theme', 'light');
    expect(window.localStorage.getItem(chassisThemeStorageKey)).toBe('light');
  });

  test('starts light when light was saved', () => {
    window.localStorage.setItem(chassisThemeStorageKey, 'light');

    render(<ChassisThemeSwitch />);

    expect(screen.getByRole('switch', { name: 'Light chassis' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(document.documentElement).toHaveAttribute('data-chassis-theme', 'light');
  });

  test('shows DARK and LIGHT on either side of the slider', () => {
    render(<ChassisThemeSwitch />);

    expect(screen.getByRole('switch', { name: 'Light chassis' })).toHaveTextContent('DARKLIGHT');
  });
});
