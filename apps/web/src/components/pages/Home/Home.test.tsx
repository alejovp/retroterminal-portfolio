import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { createTestQueryClient, renderWithRouter } from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import { Home } from './Home';

setupDom();

function queryClientWithHealthCheckAt(updatedAt: number) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.health, true, { updatedAt });
  return queryClient;
}

describe('Home', () => {
  test('shows the loading lines right after the health check answers', async () => {
    const queryClient = queryClientWithHealthCheckAt(Date.now());
    const { findByText, getByText } = renderWithRouter(<Home />, { queryClient });

    expect(await findByText(/INITIALIZING PORTFOLIO SEQUENCE/)).toBeInTheDocument();
    expect(getByText(/LOADING SKILLS/)).toBeInTheDocument();
    expect(getByText(/STATUS: READY TO WORK/)).toHaveClass('invisible');
  });

  test('shows the ready lines when the health check answered a while ago', async () => {
    const queryClient = queryClientWithHealthCheckAt(Date.now() - 10_000);
    const { findByText, getByText } = renderWithRouter(<Home />, { queryClient });

    expect(await findByText(/PORTFOLIO INITIALIZED/)).toBeInTheDocument();
    expect(getByText(/SKILLS LOADED/)).toBeInTheDocument();
    expect(getByText(/STATUS: READY TO WORK/)).not.toHaveClass('invisible');
  });

  test('links to projects and the chat', async () => {
    const queryClient = queryClientWithHealthCheckAt(Date.now());
    const { findByRole, getByRole } = renderWithRouter(<Home />, { queryClient });

    expect(await findByRole('link', { name: 'VIEW_PROJECTS' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(getByRole('link', { name: 'TALK_TO_AI' })).toHaveAttribute('href', '/chat');
  });
});
