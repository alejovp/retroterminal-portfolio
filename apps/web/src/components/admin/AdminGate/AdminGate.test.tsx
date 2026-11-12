import {
  createTestQueryClient,
  jsonResponse,
  render,
  screen,
  stubFetch,
} from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { AdminGate } from './AdminGate';

function queryClientWithContent() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.projects, []);
  queryClient.setQueryData(queryKeys.about, null);
  return queryClient;
}

describe('AdminGate', () => {
  test('shows the login form without a session', async () => {
    stubFetch(() => jsonResponse({ authenticated: false }));
    render(<AdminGate />);

    expect(await screen.findByText('RESTRICTED_AREA')).toBeInTheDocument();
  });

  test('shows the admin panel with a session', async () => {
    stubFetch(() => jsonResponse({ authenticated: true }));
    render(<AdminGate />, { queryClient: queryClientWithContent() });

    expect(await screen.findByText('SYS.ADMIN_PANEL')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'LOGOUT' })).toBeInTheDocument();
  });

  test('logging out returns to the login form', async () => {
    const calls = stubFetch(({ url }) =>
      url.endsWith('/api/admin/logout')
        ? jsonResponse({ ok: true })
        : jsonResponse({ authenticated: true }),
    );
    const { user } = render(<AdminGate />, { queryClient: queryClientWithContent() });

    await user.click(await screen.findByRole('button', { name: 'LOGOUT' }));

    expect(await screen.findByText('RESTRICTED_AREA')).toBeInTheDocument();
    expect(calls.some((call) => call.url.endsWith('/api/admin/logout'))).toBe(true);
  });

  test('shows the offline state when the session check fails', async () => {
    stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502));
    render(<AdminGate />);

    expect(await screen.findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
