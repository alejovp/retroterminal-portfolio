import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import {
  createTestQueryClient,
  jsonResponse,
  renderWithQuery,
  setupUser,
  stubFetch,
} from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import { AdminGate } from './AdminGate';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

function queryClientWithContent() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.projects, []);
  queryClient.setQueryData(queryKeys.about, null);
  return queryClient;
}

describe('AdminGate', () => {
  test('shows the login form without a session', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ authenticated: false })).restore;
    const { findByText } = renderWithQuery(<AdminGate />);

    expect(await findByText('RESTRICTED_AREA')).toBeInTheDocument();
  });

  test('shows the admin panel with a session', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ authenticated: true })).restore;
    const { findByText, getByRole } = renderWithQuery(<AdminGate />, queryClientWithContent());

    expect(await findByText('SYS.ADMIN_PANEL')).toBeInTheDocument();
    expect(getByRole('button', { name: 'LOGOUT' })).toBeInTheDocument();
  });

  test('logging out returns to the login form', async () => {
    const stub = stubFetch(({ url }) =>
      url.endsWith('/api/admin/logout')
        ? jsonResponse({ ok: true })
        : jsonResponse({ authenticated: true }),
    );
    restoreFetch = stub.restore;
    const { findByRole, findByText } = renderWithQuery(<AdminGate />, queryClientWithContent());

    await setupUser().click(await findByRole('button', { name: 'LOGOUT' }));

    expect(await findByText('RESTRICTED_AREA')).toBeInTheDocument();
    expect(stub.calls.some((call) => call.url.endsWith('/api/admin/logout'))).toBe(true);
  });

  test('shows the offline state when the session check fails', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502)).restore;
    const { findByText } = renderWithQuery(<AdminGate />);

    expect(await findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
