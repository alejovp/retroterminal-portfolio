import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { About } from '@/components/pages/About/About';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/about')({
  component: AboutPage,
});

function AboutPage() {
  useTitle('READ.ME // AVP-2026');
  return <About />;
}
