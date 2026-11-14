import { createTestQueryClient, render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import type { Project } from '@/types';
import { ProjectsSection } from './ProjectsSection';

function makeProject(position: number): Project {
  return {
    id: `project-${position}`,
    title: `Project ${position}`,
    description: `Description ${position}.`,
    year: '2026',
    tags: [],
    link: null,
    sortOrder: position,
  };
}

function queryClientWithProjects(count: number) {
  const queryClient = createTestQueryClient();
  const projects = Array.from({ length: count }, (_unused, position) => makeProject(position + 1));
  queryClient.setQueryData(queryKeys.projects, projects);

  return queryClient;
}

function projectsSection(container: HTMLElement) {
  return container.querySelector('[data-section="projects"]') as HTMLElement | null;
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('ProjectsSection', () => {
  test('renders the first four projects in order', async () => {
    render(<ProjectsSection />, { queryClient: queryClientWithProjects(5) });

    await screen.findByRole('heading', { level: 2, name: 'SELECTED_WORK' });

    const titles = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);

    expect(screen.getByRole('heading', { level: 2, name: 'SELECTED_WORK' })).toBeInTheDocument();
    expect(titles).toEqual(['Project 1', 'Project 2', 'Project 3', 'Project 4']);
  });

  test('pins with three or more projects', async () => {
    const { container } = render(<ProjectsSection />, {
      queryClient: queryClientWithProjects(3),
    });

    await screen.findByRole('heading', { level: 2, name: 'SELECTED_WORK' });

    const section = projectsSection(container);

    expect(section).toHaveAttribute('data-pinned', 'true');
    expect(section?.style.getPropertyValue('--card-count')).toBe('3');
  });

  test('does not pin with fewer than three projects', async () => {
    const { container } = render(<ProjectsSection />, {
      queryClient: queryClientWithProjects(2),
    });

    await screen.findByRole('heading', { level: 2, name: 'SELECTED_WORK' });

    expect(projectsSection(container)).toHaveAttribute('data-pinned', 'false');
  });

  test('shows the archive status while the API wakes', async () => {
    render(<ProjectsSection />);

    expect(
      await screen.findByText(/WAKING UP ARCHIVE SERVICE/, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  test('renders nothing without projects', () => {
    const { container } = render(<ProjectsSection />, {
      queryClient: queryClientWithProjects(0),
    });

    expect(projectsSection(container)).toBeNull();
  });
});
