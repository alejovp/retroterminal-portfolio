import { createTestQueryClient, jsonResponse, render, screen, stubFetch } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { About } from './About';

describe('About', () => {
  test('shows the bio', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, {
      bio: ['First paragraph.', 'Second paragraph.'],
      skills: ['React', 'TypeScript'],
    });
    render(<About />, { queryClient });

    expect(screen.getByText('First paragraph.')).toBeInTheDocument();
    expect(screen.getByText('Second paragraph.')).toBeInTheDocument();
  });

  test('lists the DOS commands', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, { bio: ['Bio.'], skills: [] });
    render(<About />, { queryClient });

    expect(screen.getByRole('heading', { name: 'DOS_COMMANDS:' })).toBeInTheDocument();

    for (const command of ['DIR', 'CLS', 'A: / C:', 'PORTFOLIO']) {
      expect(screen.getByText(command)).toBeInTheDocument();
    }
  });

  test('shows no records when there is no about content', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, null);
    render(<About />, { queryClient });

    expect(screen.getByText('NO_RECORDS_FOUND.')).toBeInTheDocument();
  });

  test('shows the offline state when the request fails', async () => {
    stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502));
    render(<About />);

    expect(await screen.findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
