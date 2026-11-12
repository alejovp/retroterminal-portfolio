import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { NotFound } from './NotFound';

describe('NotFound', () => {
  test('shows the 404 line with a link back to the root', async () => {
    render(<NotFound />, { route: '/' });

    expect(await screen.findByText('ERR: 404 // PATH_NOT_FOUND')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /RETURN_TO_ROOT/ })).toHaveAttribute('href', '/');
  });

  test('resets the document title', async () => {
    render(<NotFound />, { route: '/' });

    await screen.findByText('ERR: 404 // PATH_NOT_FOUND');
    expect(document.title).toBe('AVP-2026');
  });
});
