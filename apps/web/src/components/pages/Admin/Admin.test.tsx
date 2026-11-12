import { jsonResponse, render, screen, stubFetch } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Admin } from './Admin';

describe('Admin', () => {
  test('asks for the password when there is no session', async () => {
    stubFetch(() => jsonResponse({ authenticated: false }));
    render(<Admin />);

    expect(await screen.findByText('RESTRICTED_AREA')).toBeInTheDocument();
  });
});
