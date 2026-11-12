import { jsonResponse, render, screen, stubFetch } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { PasswordLogin } from './PasswordLogin';

const passwordField = () => screen.getByLabelText(/SECURITY_KEY/);

describe('PasswordLogin', () => {
  test('cannot submit an empty password', () => {
    render(<PasswordLogin />);

    expect(screen.getByRole('button', { name: 'AUTHENTICATE' })).toBeDisabled();
  });

  test('a correct password marks the session as logged in', async () => {
    const calls = stubFetch(() => jsonResponse({ ok: true }));
    const { user, queryClient } = render(<PasswordLogin />);

    await user.type(passwordField(), 'correct horse{Enter}');

    expect(calls[0].url).toEndWith('/api/admin/login');
    expect(JSON.parse(calls[0].body)).toEqual({ password: 'correct horse' });
    expect(queryClient.getQueryData(queryKeys.session)).toEqual({ authenticated: true });
  });

  test('a wrong password shows access denied and clears the field', async () => {
    stubFetch(() => jsonResponse({ error: 'UNAUTHORIZED' }, 401));
    const { user } = render(<PasswordLogin />);

    await user.type(passwordField(), 'wrong{Enter}');

    expect(await screen.findByText('ACCESS_DENIED.')).toBeInTheDocument();
    expect(passwordField()).toHaveValue('');
  });

  test('shows login disabled when the server has no password set', async () => {
    stubFetch(() => jsonResponse({ error: 'NOT_FOUND' }, 404));
    const { user } = render(<PasswordLogin />);

    await user.type(passwordField(), 'anything{Enter}');

    expect(await screen.findByText('LOGIN_DISABLED.')).toBeInTheDocument();
  });
});
