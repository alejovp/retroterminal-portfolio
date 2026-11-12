import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import { jsonResponse, renderWithQuery, setupUser, stubFetch } from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import { PasswordLogin } from './PasswordLogin';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

async function submitPassword(getByLabelText: (text: RegExp) => HTMLElement, password: string) {
  const user = setupUser();
  await user.type(getByLabelText(/SECURITY_KEY/), password);
  await user.keyboard('{Enter}');
}

describe('PasswordLogin', () => {
  test('cannot submit an empty password', () => {
    const { getByRole } = renderWithQuery(<PasswordLogin />);

    expect(getByRole('button', { name: 'AUTHENTICATE' })).toBeDisabled();
  });

  test('a correct password marks the session as logged in', async () => {
    const stub = stubFetch(() => jsonResponse({ ok: true }));
    restoreFetch = stub.restore;
    const { getByLabelText, queryClient } = renderWithQuery(<PasswordLogin />);

    await submitPassword(getByLabelText, 'correct horse');

    expect(stub.calls[0].url).toEndWith('/api/admin/login');
    expect(JSON.parse(stub.calls[0].body)).toEqual({ password: 'correct horse' });
    expect(queryClient.getQueryData(queryKeys.session)).toEqual({ authenticated: true });
  });

  test('a wrong password shows access denied and clears the field', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'UNAUTHORIZED' }, 401)).restore;
    const { getByLabelText, findByText } = renderWithQuery(<PasswordLogin />);

    await submitPassword(getByLabelText, 'wrong');

    expect(await findByText('ACCESS_DENIED.')).toBeInTheDocument();
    expect(getByLabelText(/SECURITY_KEY/)).toHaveValue('');
  });

  test('shows login disabled when the server has no password set', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'NOT_FOUND' }, 404)).restore;
    const { getByLabelText, findByText } = renderWithQuery(<PasswordLogin />);

    await submitPassword(getByLabelText, 'anything');

    expect(await findByText('LOGIN_DISABLED.')).toBeInTheDocument();
  });
});
