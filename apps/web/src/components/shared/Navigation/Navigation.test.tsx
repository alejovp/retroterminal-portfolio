import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { renderWithRouter } from '../../../../tests/render';
import { Navigation } from './Navigation';

setupDom();

describe('Navigation', () => {
  test('links to every section', async () => {
    const { findByRole, getByRole } = renderWithRouter(<Navigation />);

    expect(await findByRole('link', { name: /SYS\.ROOT/ })).toHaveAttribute('href', '/');
    expect(getByRole('link', { name: /DIR\.PROJ/ })).toHaveAttribute('href', '/projects');
    expect(getByRole('link', { name: /READ\.ME/ })).toHaveAttribute('href', '/about');
    expect(getByRole('link', { name: /EXEC\.AI/ })).toHaveAttribute('href', '/chat');
    expect(getByRole('link', { name: /SYS\.CONFIG/ })).toHaveAttribute('href', '/admin');
  });

  test('marks only the current section as active', async () => {
    const { findByRole, getByRole } = renderWithRouter(<Navigation />, { path: '/projects' });

    expect(await findByRole('link', { name: /DIR\.PROJ/ })).toHaveAttribute('aria-current', 'page');
    expect(getByRole('link', { name: /SYS\.ROOT/ })).not.toHaveAttribute('aria-current');
  });
});
