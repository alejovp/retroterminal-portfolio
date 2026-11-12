import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import {
  createTestQueryClient,
  jsonResponse,
  renderWithQuery,
  stubFetch,
} from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import type { Project } from '@/types';
import { Projects } from './Projects';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

const projects: Project[] = [
  {
    id: 'project-one',
    title: 'First Project',
    description: 'One.',
    year: '2025',
    tags: [],
    link: null,
    sortOrder: 0,
  },
  {
    id: 'project-two',
    title: 'Second Project',
    description: 'Two.',
    year: '2026',
    tags: [],
    link: null,
    sortOrder: 1,
  },
];

describe('Projects', () => {
  test('shows a card per project', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.projects, projects);
    const { getByText } = renderWithQuery(<Projects />, queryClient);

    expect(getByText('First Project')).toBeInTheDocument();
    expect(getByText('Second Project')).toBeInTheDocument();
  });

  test('shows no records when there are no projects', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.projects, []);
    const { getByText } = renderWithQuery(<Projects />, queryClient);

    expect(getByText('NO_RECORDS_FOUND.')).toBeInTheDocument();
  });

  test('shows the offline state when the request fails', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502)).restore;
    const { findByText } = renderWithQuery(<Projects />);

    expect(await findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
