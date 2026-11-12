import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { renderWithRouter } from '../../../../tests/render';
import { NotFound } from './NotFound';

setupDom();

describe('NotFound', () => {
  test('shows the 404 line with a link back to the root', async () => {
    const { findByText, getByRole } = renderWithRouter(<NotFound />);

    expect(await findByText('ERR: 404 // PATH_NOT_FOUND')).toBeInTheDocument();
    expect(getByRole('link', { name: /RETURN_TO_ROOT/ })).toHaveAttribute('href', '/');
  });

  test('resets the document title', async () => {
    const { findByText } = renderWithRouter(<NotFound />);

    await findByText('ERR: 404 // PATH_NOT_FOUND');
    expect(document.title).toBe('AVP-2026');
  });
});
