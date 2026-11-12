import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import { jsonResponse, renderWithQuery, stubFetch } from '../../../../tests/render';
import { Admin } from './Admin';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

describe('Admin', () => {
  test('asks for the password when there is no session', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ authenticated: false })).restore;
    const { findByText } = renderWithQuery(<Admin />);

    expect(await findByText('RESTRICTED_AREA')).toBeInTheDocument();
  });
});
