import {
  createTestQueryClient,
  jsonResponse,
  render,
  screen,
  stubFetch,
  waitFor,
  within,
} from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import type { Project } from '@/types';
import type { Guard } from '@/components/admin/types';
import { ProjectsManager } from './ProjectsManager';

const project: Project = {
  id: 'project-one',
  title: 'First Project',
  description: 'One.',
  year: '2025',
  tags: ['React', 'Three.js'],
  link: null,
  siteLink: null,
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
  const result = render(
    <ProjectsManager
      onStatus={onStatus}
      guard={guard}
    />,
    { queryClient },
  );
  return { ...result, onStatus };
}

describe('ProjectsManager', () => {
  test('lists the projects with their year', () => {
    renderManager();

    expect(screen.getByText('First Project')).toBeInTheDocument();
    expect(screen.getByText('[2025]')).toBeInTheDocument();
  });

  test('edit opens the form filled with the project', async () => {
    const { user } = renderManager();

    await user.click(screen.getByRole('button', { name: '[EDIT]' }));

    expect(screen.getByText(/EDIT_ENTRY/)).toBeInTheDocument();
    expect(screen.getByLabelText('TITLE')).toHaveValue('First Project');
    expect(screen.getByLabelText(/TAGS/)).toHaveValue('React, Three.js');
    expect(screen.getByLabelText(/ORDER/)).toHaveValue(3);
  });

  test('cancel closes the form', async () => {
    const { user } = renderManager();

    await user.click(screen.getByRole('button', { name: '[EDIT]' }));
    await user.click(screen.getByRole('button', { name: 'CANCEL' }));

    expect(screen.getByText('First Project')).toBeInTheDocument();
  });

  test('saves an edited project and reports it', async () => {
    const calls = stubFetch(({ method }) =>
      method === 'PUT'
        ? jsonResponse({ ...project, title: 'Renamed Project' })
        : jsonResponse([project]),
    );
    const { user, onStatus } = renderManager();

    await user.click(screen.getByRole('button', { name: '[EDIT]' }));
    await user.clear(screen.getByLabelText('TITLE'));
    await user.type(screen.getByLabelText('TITLE'), 'Renamed Project');
    await user.click(screen.getByRole('button', { name: 'SAVE_CHANGES' }));

    const put = calls.find((call) => call.method === 'PUT');
    expect(put?.url).toEndWith('/api/admin/projects/project-one');
    expect(JSON.parse(put?.body ?? '')).toEqual({
      title: 'Renamed Project',
      description: 'One.',
      year: '2025',
      tags: ['React', 'Three.js'],
      link: null,
      siteLink: null,
      sortOrder: 3,
    });
    expect(onStatus).toHaveBeenCalledWith('PROJECT_WRITTEN_TO_DISK');
  });

  test('creates a new project and reports it', async () => {
    const calls = stubFetch(({ method }) =>
      method === 'POST' ? jsonResponse({ ...project, id: 'new-id' }) : jsonResponse([project]),
    );
    const { user, onStatus } = renderManager();

    await user.click(screen.getByRole('button', { name: '+ INITIALIZE_NEW_PROJECT' }));
    await user.type(screen.getByLabelText('TITLE'), 'New Project');
    await user.clear(screen.getByLabelText('YEAR'));
    await user.type(screen.getByLabelText('YEAR'), '2026');
    await user.type(screen.getByLabelText('DESCRIPTION'), 'Fresh.');
    await user.type(screen.getByLabelText(/TAGS/), 'Bun, Hono');
    await user.type(screen.getByLabelText(/SITE URL/), ' https://example.com ');
    await user.type(screen.getByLabelText(/SOURCE URL/), 'https://example.com/source');
    await user.click(screen.getByRole('button', { name: 'SAVE_CHANGES' }));

    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url).toEndWith('/api/admin/projects');
    expect(JSON.parse(post?.body ?? '')).toEqual({
      title: 'New Project',
      description: 'Fresh.',
      year: '2026',
      tags: ['Bun', 'Hono'],
      link: 'https://example.com/source',
      siteLink: 'https://example.com',
      sortOrder: 0,
    });
    expect(onStatus).toHaveBeenCalledWith('PROJECT_WRITTEN_TO_DISK');
  });

  test('deletes a project after confirming in the modal', async () => {
    const calls = stubFetch(({ method }) =>
      method === 'DELETE' ? jsonResponse({ ok: true }) : jsonResponse([]),
    );
    const { user, onStatus } = renderManager();

    await user.click(screen.getByRole('button', { name: '[DELETE]' }));

    const dialog = screen.getByRole('dialog', { name: 'CONFIRM_DELETION' });

    expect(dialog).toHaveTextContent('ERASE "First Project" FROM THE ARCHIVE?');

    await user.click(within(dialog).getByRole('button', { name: 'DELETE' }));

    await waitFor(() => {
      expect(onStatus).toHaveBeenCalledWith('PROJECT_ERASED');
    });

    const deleteCall = calls.find((call) => call.method === 'DELETE');

    expect(deleteCall?.url).toEndWith('/api/admin/projects/project-one');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('keeps the project when the deletion is cancelled', async () => {
    const calls = stubFetch(() => jsonResponse([]));
    const { user, onStatus } = renderManager();

    await user.click(screen.getByRole('button', { name: '[DELETE]' }));
    await user.click(screen.getByRole('button', { name: 'CANCEL' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.find((call) => call.method === 'DELETE')).toBeUndefined();
    expect(onStatus).not.toHaveBeenCalled();
  });

  test('removes the confirmation when the manager unmounts', async () => {
    const calls = stubFetch(() => jsonResponse([]));
    const { user, unmount, onStatus } = renderManager();

    await user.click(screen.getByRole('button', { name: '[DELETE]' }));

    expect(screen.getByRole('dialog', { name: 'CONFIRM_DELETION' })).toBeInTheDocument();

    unmount();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.find((call) => call.method === 'DELETE')).toBeUndefined();
    expect(onStatus).not.toHaveBeenCalled();
  });
});
