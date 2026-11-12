import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Navigation } from './Navigation';

describe('Navigation', () => {
  test('links to every section', async () => {
    render(<Navigation />, { route: '/' });

    expect(await screen.findByRole('link', { name: /SYS\.ROOT/ })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /DIR\.PROJ/ })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('link', { name: /READ\.ME/ })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: /EXEC\.AI/ })).toHaveAttribute('href', '/chat');
    expect(screen.getByRole('link', { name: /SYS\.CONFIG/ })).toHaveAttribute('href', '/admin');
  });

  test('marks only the current section as active', async () => {
    render(<Navigation />, { route: '/projects' });

    expect(await screen.findByRole('link', { name: /DIR\.PROJ/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /SYS\.ROOT/ })).not.toHaveAttribute('aria-current');
  });
});
