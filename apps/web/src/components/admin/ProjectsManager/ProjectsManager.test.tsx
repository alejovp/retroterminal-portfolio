import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';
import {
  createTestQueryClient,
  jsonResponse,
  renderWithQuery,
  setupUser,
  stubFetch,
} from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import type { Project } from '@/types';
import type { Guard } from '@/components/admin/manager-props';
import { ProjectsManager } from './ProjectsManager';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

const project: Project = {
  id: 'project-one',
  title: 'First Project',
  description: 'One.',
  year: '2025',
  tags: ['React', 'Three.js'],
  link: null,
  sortOrder: 3,
};

const guard: Guard = async (action) => {
  try {
    return await action();
  } catch {
    return undefined;
  }
};

function renderManager() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.projects, [project]);
  const onStatus = mock((_msg: string) => {});
  const result = renderWithQuery(
    <ProjectsManager
      onStatus={onStatus}
      guard={guard}
    />,
    queryClient,
  );
  return { ...result, onStatus };
}

describe('ProjectsManager', () => {
  test('lists the projects with their year', () => {
    const { getByText } = renderManager();

    expect(getByText('First Project')).toBeInTheDocument();
    expect(getByText('[2025]')).toBeInTheDocument();
  });

  test('edit opens the form filled with the project', async () => {
    const { getByRole, getByText, getByDisplayValue } = renderManager();

    await setupUser().click(getByRole('button', { name: '[EDIT]' }));

    expect(getByText(/EDIT_ENTRY/)).toBeInTheDocument();
    expect(getByDisplayValue('First Project')).toBeInTheDocument();
    expect(getByDisplayValue('React, Three.js')).toBeInTheDocument();
    expect(getByRole('spinbutton')).toHaveValue(3);
  });

  test('cancel closes the form', async () => {
    const user = setupUser();
    const { getByRole, getByText } = renderManager();

    await user.click(getByRole('button', { name: '[EDIT]' }));
    await user.click(getByRole('button', { name: 'CANCEL' }));

    expect(getByText('First Project')).toBeInTheDocument();
  });

  test('creates a new project and reports it', async () => {
    const stub = stubFetch(({ method }) =>
      method === 'POST' ? jsonResponse({ ...project, id: 'new-id' }) : jsonResponse([project]),
    );
    restoreFetch = stub.restore;
    const user = setupUser();
    const { getByRole, getAllByRole, onStatus } = renderManager();

    await user.click(getByRole('button', { name: '+ INITIALIZE_NEW_PROJECT' }));
    const [title, year, description, tags, link] = getAllByRole('textbox');
    await user.type(title, 'New Project');
    await user.clear(year);
    await user.type(year, '2026');
    await user.type(description, 'Fresh.');
    await user.type(tags, 'Bun, Hono');
    await user.type(link, ' https://example.com ');
    await user.click(getByRole('button', { name: 'SAVE_CHANGES' }));

    const post = stub.calls.find((call) => call.method === 'POST');
    expect(post?.url).toEndWith('/api/admin/projects');
    expect(JSON.parse(post?.body ?? '')).toEqual({
      title: 'New Project',
      description: 'Fresh.',
      year: '2026',
      tags: ['Bun', 'Hono'],
      link: 'https://example.com',
      sortOrder: 0,
    });
    expect(onStatus).toHaveBeenCalledWith('PROJECT_WRITTEN_TO_DISK');
  });

  test('deletes a project after confirmation', async () => {
    const confirmSpy = spyOn(window, 'confirm').mockImplementation(() => true);
    const stub = stubFetch(({ method }) =>
      method === 'DELETE' ? jsonResponse({ ok: true }) : jsonResponse([]),
    );
    restoreFetch = stub.restore;
    const { getByRole, onStatus } = renderManager();

    await setupUser().click(getByRole('button', { name: '[DELETE]' }));

    const deleteCall = stub.calls.find((call) => call.method === 'DELETE');
    expect(deleteCall?.url).toEndWith('/api/admin/projects/project-one');
    expect(onStatus).toHaveBeenCalledWith('PROJECT_ERASED');
    confirmSpy.mockRestore();
  });
});
