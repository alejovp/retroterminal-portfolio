import { createTestQueryClient, render, screen } from '../../../../tests/test-utils';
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

describe('ContentEditor', () => {
  test('starts on the projects tab', () => {
    render(<ContentEditor />, { queryClient: queryClientWithContent() });

    expect(screen.getByRole('button', newProjectButton)).toBeInTheDocument();
  });

  test('switches to the bio tab', async () => {
    const { user } = render(<ContentEditor />, { queryClient: queryClientWithContent() });

    await user.click(screen.getByRole('button', { name: 'DB.BIO' }));

    expect(screen.getByText(/BIO_DATA/)).toBeInTheDocument();
    expect(screen.queryByRole('button', newProjectButton)).not.toBeInTheDocument();
  });

  test('shows the error line when a write is rejected', async () => {
    const { user } = render(<ContentEditor />, { queryClient: queryClientWithContent() });

    await user.click(screen.getByRole('button', newProjectButton));
    await user.click(screen.getByRole('button', { name: 'SAVE_CHANGES' }));

    expect(await screen.findByText('ERR: INVALID_INPUT')).toBeInTheDocument();
  });
});
