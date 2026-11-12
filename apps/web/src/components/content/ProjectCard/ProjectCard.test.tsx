import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import type { Project } from '@/types';
import { ProjectCard } from './ProjectCard';

const project: Project = {
  id: 'a1b2c3d4e5f6',
  title: 'CRT Portfolio',
  description: 'A retro terminal portfolio.',
  year: '2026',
  tags: ['React', 'Three.js'],
  link: 'https://example.com/source',
  sortOrder: 0,
};

describe('ProjectCard', () => {
  test('shows the title, description, tags and short id', () => {
    render(<ProjectCard project={project} />);

    expect(screen.getByText('CRT Portfolio')).toBeInTheDocument();
    expect(screen.getByText('A retro terminal portfolio.')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Three.js')).toBeInTheDocument();
    expect(screen.getByText('ID: 2026-a1b2c3d4')).toBeInTheDocument();
  });

  test('links to the source when there is a link', () => {
    render(<ProjectCard project={project} />);

    expect(screen.getByRole('link', { name: /ACCESS_SOURCE/ })).toHaveAttribute(
      'href',
      'https://example.com/source',
    );
  });

  test('shows a disabled source line when there is no link', () => {
    render(<ProjectCard project={{ ...project, link: null }} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(/ACCESS_SOURCE/)).toBeInTheDocument();
  });
});
