import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Home } from '@/components/pages/Home/Home';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  useTitle('SYS.ROOT // AVP-2026');
  return <Home />;
}
