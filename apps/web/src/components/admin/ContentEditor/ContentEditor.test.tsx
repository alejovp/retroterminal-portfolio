import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { createTestQueryClient, renderWithQuery, setupUser } from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import { ContentEditor } from './ContentEditor';

setupDom();

function queryClientWithContent() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.projects, []);
  queryClient.setQueryData(queryKeys.about, { bio: ['Bio.'], skills: ['React'] });
  return queryClient;
}

describe('ContentEditor', () => {
  test('starts on the projects tab', () => {
    const { getByRole } = renderWithQuery(<ContentEditor />, queryClientWithContent());

    expect(getByRole('button', { name: '+ INITIALIZE_NEW_PROJECT' })).toBeInTheDocument();
  });

  test('switches to the bio tab', async () => {
    const { getByRole, getByText, queryByRole } = renderWithQuery(
      <ContentEditor />,
      queryClientWithContent(),
    );

    await setupUser().click(getByRole('button', { name: 'DB.BIO' }));

    expect(getByText(/BIO_DATA/)).toBeInTheDocument();
    expect(queryByRole('button', { name: '+ INITIALIZE_NEW_PROJECT' })).not.toBeInTheDocument();
  });

  test('shows the error line when a write is rejected', async () => {
    const user = setupUser();
    const { getByRole, findByText } = renderWithQuery(<ContentEditor />, queryClientWithContent());

    await user.click(getByRole('button', { name: '+ INITIALIZE_NEW_PROJECT' }));
    await user.click(getByRole('button', { name: 'SAVE_CHANGES' }));

    expect(await findByText('ERR: INVALID_INPUT')).toBeInTheDocument();
  });
});
