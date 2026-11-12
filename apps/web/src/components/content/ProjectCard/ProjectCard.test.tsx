import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { render } from '@testing-library/react';
import type { Project } from '@/types';
import { ProjectCard } from './ProjectCard';

setupDom();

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
    const { getByText } = render(<ProjectCard project={project} />);

    expect(getByText('CRT Portfolio')).toBeInTheDocument();
    expect(getByText('A retro terminal portfolio.')).toBeInTheDocument();
    expect(getByText('React')).toBeInTheDocument();
    expect(getByText('Three.js')).toBeInTheDocument();
    expect(getByText('ID: 2026-a1b2c3d4')).toBeInTheDocument();
  });

  test('links to the source when there is a link', () => {
    const { getByRole } = render(<ProjectCard project={project} />);

    expect(getByRole('link', { name: /ACCESS_SOURCE/ })).toHaveAttribute(
      'href',
      'https://example.com/source',
    );
  });

  test('shows a disabled source line when there is no link', () => {
    const { getByText, queryByRole } = render(<ProjectCard project={{ ...project, link: null }} />);

    expect(queryByRole('link')).not.toBeInTheDocument();
    expect(getByText(/ACCESS_SOURCE/)).toBeInTheDocument();
  });
});
