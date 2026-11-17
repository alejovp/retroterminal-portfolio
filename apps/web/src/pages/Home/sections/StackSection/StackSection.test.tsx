import { createTestQueryClient, render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { StackSection } from './StackSection';

const skills = ['React', 'TypeScript', 'Bun', 'Hono', 'Postgres'];

function queryClientWithAbout(about: unknown) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.about, about);

  return queryClient;
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('StackSection', () => {
  test('renders each skill once for screen readers in two rows', () => {
    const { container } = render(<StackSection />, {
      queryClient: queryClientWithAbout({ bio: [], skills }),
    });

    const rows = Array.from(container.querySelectorAll('.stack-row'));

    expect(rows.map((row) => row.getAttribute('data-direction'))).toEqual(['left', 'right']);

    for (const skill of skills) {
      const copies = screen.getAllByText(skill);
      const readable = copies.filter((copy) => copy.closest('[aria-hidden="true"]') === null);

      expect(copies.length).toBe(2);
      expect(readable.length).toBe(1);
    }
  });

  test('renders nothing while skills load', () => {
    const { container } = render(<StackSection />);

    expect(container.querySelector('[data-section="stack"]')).toBeNull();
  });

  test('renders nothing without skills', () => {
    const withoutAbout = render(<StackSection />, { queryClient: queryClientWithAbout(null) });

    expect(withoutAbout.container.querySelector('[data-section="stack"]')).toBeNull();

    withoutAbout.unmount();

    const withEmptySkills = render(<StackSection />, {
      queryClient: queryClientWithAbout({ bio: [], skills: [] }),
    });

    expect(withEmptySkills.container.querySelector('[data-section="stack"]')).toBeNull();
  });
});
