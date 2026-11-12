import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, mock, test } from 'bun:test';
import {
  createTestQueryClient,
  jsonResponse,
  renderWithQuery,
  setupUser,
  stubFetch,
} from '../../../../tests/render';
import { queryKeys } from '@/services/queries';
import type { AboutData } from '@/types';
import type { Guard } from '@/components/admin/manager-props';
import { AboutManager } from './AboutManager';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

const guard: Guard = async (action) => {
  try {
    return await action();
  } catch {
    return undefined;
  }
};

function renderManager(about: AboutData | null) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.about, about);
  const onStatus = mock((_msg: string) => {});
  const result = renderWithQuery(
    <AboutManager
      onStatus={onStatus}
      guard={guard}
    />,
    queryClient,
  );
  return { ...result, onStatus };
}

describe('AboutManager', () => {
  test('fills the fields from the saved about content', () => {
    const { getAllByRole } = renderManager({
      bio: ['First.', 'Second.'],
      skills: ['React', 'Bun'],
    });
    const [bio, skills] = getAllByRole('textbox');

    expect(bio).toHaveValue('First.\n\nSecond.');
    expect(skills).toHaveValue('React\nBun');
  });

  test('starts empty when there is no about content yet', () => {
    const { getAllByRole, getByRole } = renderManager(null);
    const [bio, skills] = getAllByRole('textbox');

    expect(bio).toHaveValue('');
    expect(skills).toHaveValue('');
    expect(getByRole('button', { name: 'EXECUTE_UPDATE' })).toBeEnabled();
  });

  test('saves the edited content and reports it', async () => {
    const saved = { bio: ['First.'], skills: ['Go'] };
    const stub = stubFetch(() => jsonResponse(saved));
    restoreFetch = stub.restore;
    const user = setupUser();
    const { getAllByRole, getByRole, onStatus } = renderManager({
      bio: ['First.'],
      skills: ['React'],
    });
    const [, skills] = getAllByRole('textbox');

    await user.clear(skills);
    await user.type(skills, 'Go');
    await user.click(getByRole('button', { name: 'EXECUTE_UPDATE' }));

    expect(stub.calls[0].url).toEndWith('/api/admin/about');
    expect(stub.calls[0].method).toBe('PUT');
    expect(JSON.parse(stub.calls[0].body)).toEqual(saved);
    expect(onStatus).toHaveBeenCalledWith('BIO_CONFIG_UPDATED');
  });
});
