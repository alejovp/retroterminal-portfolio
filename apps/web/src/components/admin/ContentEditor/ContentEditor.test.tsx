import {
  createTestQueryClient,
  jsonResponse,
  render,
  screen,
  stubFetch,
  waitFor,
} from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { ContentEditor } from './ContentEditor';

function queryClientWithContent() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.projects, []);
  queryClient.setQueryData(queryKeys.about, { bio: ['Bio.'], skills: ['React'] });
  return queryClient;
}

const newProjectButton = { name: '+ INITIALIZE_NEW_PROJECT' };

async function fillNewProject(user: ReturnType<typeof render>['user']) {
  await user.click(screen.getByRole('button', newProjectButton));
  await user.type(screen.getByLabelText('TITLE'), 'New Project');
  await user.type(screen.getByLabelText('DESCRIPTION'), 'Fresh.');
  await user.click(screen.getByRole('button', { name: 'SAVE_CHANGES' }));
}

describe('ContentEditor', () => {
  test('starts on the projects tab', () => {
    render(<ContentEditor />, { queryClient: queryClientWithContent() });

    expect(screen.getByRole('button', newProjectButton)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'DB.PROJECTS' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('switches to the bio tab', async () => {
    const { user } = render(<ContentEditor />, { queryClient: queryClientWithContent() });

    await user.click(screen.getByRole('tab', { name: 'DB.BIO' }));

    expect(screen.getByRole('tab', { name: 'DB.BIO' })).toHaveAttribute('aria-selected', 'true');

    expect(screen.getByText(/BIO_DATA/)).toBeInTheDocument();
    expect(screen.queryByRole('button', newProjectButton)).not.toBeInTheDocument();
  });

  test('shows the error line when required fields are missing', async () => {
    const { user } = render(<ContentEditor />, { queryClient: queryClientWithContent() });

    await user.click(screen.getByRole('button', newProjectButton));
    await user.click(screen.getByRole('button', { name: 'SAVE_CHANGES' }));

    expect(await screen.findByText('ERR: INVALID_INPUT')).toBeInTheDocument();
  });

  test('shows the server error line when the API rejects the write', async () => {
    stubFetch(() => jsonResponse({ error: 'RATE_LIMITED' }, 429));
    const { user } = render(<ContentEditor />, { queryClient: queryClientWithContent() });

    await fillNewProject(user);

    expect(await screen.findByText('ERR: RATE_LIMITED')).toBeInTheDocument();
  });

  test('logs out when the API rejects the write as unauthorized', async () => {
    stubFetch(() => jsonResponse({ error: 'UNAUTHORIZED' }, 401));
    const { user, queryClient } = render(<ContentEditor />, {
      queryClient: queryClientWithContent(),
    });

    await fillNewProject(user);

    await waitFor(() => {
      expect(queryClient.getQueryData(queryKeys.session)).toEqual({ authenticated: false });
    });
    expect(screen.queryByText(/^ERR:/)).not.toBeInTheDocument();
  });
});
