import { createTestQueryClient, jsonResponse, render, screen, stubFetch } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import type { Project } from '@/types';
import { Projects } from './Projects';

const projects: Project[] = [
  {
    id: 'project-one',
    title: 'First Project',
    description: 'One.',
    year: '2025',
    tags: [],
    link: null,
    siteLink: null,
    sortOrder: 0,
  },
  {
    id: 'project-two',
    title: 'Second Project',
    description: 'Two.',
    year: '2026',
    tags: [],
    link: null,
    siteLink: null,
    sortOrder: 1,
  },
];

describe('Projects', () => {
  test('shows a card per project', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.projects, projects);
    render(<Projects />, { queryClient });

    expect(screen.getByText('First Project')).toBeInTheDocument();
    expect(screen.getByText('Second Project')).toBeInTheDocument();
  });

  test('shows no records when there are no projects', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.projects, []);
    render(<Projects />, { queryClient });

    expect(screen.getByText('NO_RECORDS_FOUND.')).toBeInTheDocument();
  });

  test('shows the offline state when the request fails', async () => {
    stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502));
    render(<Projects />);

    expect(await screen.findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
