import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Navigation } from './Navigation';

describe('Navigation', () => {
  test('links to every visible section', async () => {
    render(<Navigation />, { route: '/' });

    expect(await screen.findByRole('link', { name: /SYS\.ROOT/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /READ\.ME/ })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: /EXEC\.AI/ })).toHaveAttribute('href', '/chat');
    expect(screen.getByRole('link', { name: /SYS\.CONFIG/ })).toHaveAttribute('href', '/admin');
  });

  test('hides the projects section', async () => {
    render(<Navigation />, { route: '/' });

    await screen.findByRole('link', { name: /SYS\.ROOT/ });

    expect(screen.queryByRole('link', { name: /DIR\.PROJ/ })).toBeNull();
  });

  test('marks only the current section as active', async () => {
    render(<Navigation />, { route: '/about' });

    expect(await screen.findByRole('link', { name: /READ\.ME/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /SYS\.ROOT/ })).not.toHaveAttribute('aria-current');
  });
});
