import { createTestQueryClient, render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { Home } from './Home';

function queryClientWithHealthCheckAt(updatedAt: number) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.health, true, { updatedAt });
  return queryClient;
}

describe('Home', () => {
  test('shows the loading lines right after the health check answers', async () => {
    render(<Home />, { route: '/', queryClient: queryClientWithHealthCheckAt(Date.now()) });

    expect(await screen.findByText(/INITIALIZING PORTFOLIO SEQUENCE/)).toBeInTheDocument();
    expect(screen.getByText(/LOADING SKILLS/)).toBeInTheDocument();
    expect(screen.getByText(/STATUS: READY TO WORK/)).toHaveClass('invisible');
  });

  test('shows the ready lines when the health check answered a while ago', async () => {
    render(<Home />, {
      route: '/',
      queryClient: queryClientWithHealthCheckAt(Date.now() - 10_000),
    });

    expect(await screen.findByText(/PORTFOLIO INITIALIZED/)).toBeInTheDocument();
    expect(screen.getByText(/SKILLS LOADED/)).toBeInTheDocument();
    expect(screen.getByText(/STATUS: READY TO WORK/)).not.toHaveClass('invisible');
  });

  test('links to projects and the chat', async () => {
    render(<Home />, { route: '/', queryClient: queryClientWithHealthCheckAt(Date.now()) });

    expect(await screen.findByRole('link', { name: 'VIEW_PROJECTS' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(screen.getByRole('link', { name: 'TALK_TO_AI' })).toHaveAttribute('href', '/chat');
  });
});
