import {
  createTestQueryClient,
  jsonResponse,
  render,
  screen,
  stubFetch,
} from '../../../../tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import type { AboutData } from '@/types';
import type { Guard } from '@/components/admin/types';
import { AboutManager } from './AboutManager';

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
  const result = render(
    <AboutManager
      onStatus={onStatus}
      guard={guard}
    />,
    { queryClient },
  );
  return { ...result, onStatus };
}

describe('AboutManager', () => {
  test('fills the fields from the saved about content', () => {
    renderManager({ bio: ['First.', 'Second.'], skills: ['React', 'Bun'] });

    expect(screen.getByLabelText(/BIO_DATA/)).toHaveValue('First.\n\nSecond.');
    expect(screen.getByLabelText(/SKILLS_MATRIX/)).toHaveValue('React\nBun');
  });

  test('starts empty when there is no about content yet', () => {
    renderManager(null);

    expect(screen.getByLabelText(/BIO_DATA/)).toHaveValue('');
    expect(screen.getByLabelText(/SKILLS_MATRIX/)).toHaveValue('');
    expect(screen.getByRole('button', { name: 'EXECUTE_UPDATE' })).toBeEnabled();
  });

  test('saves the edited content and reports it', async () => {
    const saved = { bio: ['First.'], skills: ['Go'] };
    const calls = stubFetch(() => jsonResponse(saved));
    const { user, onStatus } = renderManager({ bio: ['First.'], skills: ['React'] });
    const skills = screen.getByLabelText(/SKILLS_MATRIX/);

    await user.clear(skills);
    await user.type(skills, 'Go');
    await user.click(screen.getByRole('button', { name: 'EXECUTE_UPDATE' }));

    expect(calls[0].url).toEndWith('/api/admin/about');
    expect(calls[0].method).toBe('PUT');
    expect(JSON.parse(calls[0].body)).toEqual(saved);
    expect(onStatus).toHaveBeenCalledWith('BIO_CONFIG_UPDATED');
  });
});
