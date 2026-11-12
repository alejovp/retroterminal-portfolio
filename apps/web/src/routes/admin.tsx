import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Admin } from '@/components/pages/Admin/Admin';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/admin')({
  component: AdminPage,
});

function AdminPage() {
  useTitle('SYS.CONFIG // AVP-2026');
  return <Admin />;
}
