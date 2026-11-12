import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import {
  createTestQueryClient,
  jsonResponse,
  renderWithQuery,
  stubFetch,
} from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import { About } from './About';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

describe('About', () => {
  test('shows the bio and the skill matrix', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, {
      bio: ['First paragraph.', 'Second paragraph.'],
      skills: ['React', 'TypeScript'],
    });
    const { getByText } = renderWithQuery(<About />, queryClient);

    expect(getByText('First paragraph.')).toBeInTheDocument();
    expect(getByText('Second paragraph.')).toBeInTheDocument();
    expect(getByText('React')).toBeInTheDocument();
    expect(getByText('TypeScript')).toBeInTheDocument();
  });

  test('shows no records when there is no about content', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, null);
    const { getByText } = renderWithQuery(<About />, queryClient);

    expect(getByText('NO_RECORDS_FOUND.')).toBeInTheDocument();
  });

  test('shows the offline state when the request fails', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'UPSTREAM_ERROR' }, 502)).restore;
    const { findByText } = renderWithQuery(<About />);

    expect(await findByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
  });
});
