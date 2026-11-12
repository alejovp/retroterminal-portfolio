import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Projects } from '@/components/pages/Projects/Projects';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/projects')({
  component: ProjectsPage,
});

function ProjectsPage() {
  useTitle('DIR.PROJ // AVP-2026');
  return <Projects />;
}
