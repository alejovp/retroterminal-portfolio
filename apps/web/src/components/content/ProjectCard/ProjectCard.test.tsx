import { render, screen } from '@tests/test-utils';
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
  siteLink: 'https://example.com',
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

  test('links to the live site and the source when both are set', () => {
    render(<ProjectCard project={project} />);

    expect(screen.getByRole('link', { name: /LAUNCH_SITE/ })).toHaveAttribute(
      'href',
      'https://example.com',
    );
    expect(screen.getByRole('link', { name: /ACCESS_SOURCE/ })).toHaveAttribute(
      'href',
      'https://example.com/source',
    );
  });

  test('opens both links in a new tab', () => {
    render(<ProjectCard project={project} />);

    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('shows only the link that is set', () => {
    render(<ProjectCard project={{ ...project, link: null }} />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /LAUNCH_SITE/ })).toBeInTheDocument();
  });

  test('shows no link buttons when neither link is set', () => {
    render(<ProjectCard project={{ ...project, link: null, siteLink: null }} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
