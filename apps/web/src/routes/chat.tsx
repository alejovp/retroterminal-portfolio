import React from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Chat } from '@/components/pages/Chat/Chat';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import { healthQuery } from '../services/queries';
import { useArchiveStatus } from '../services/use-archive-status';
import { useTitle } from '../services/use-title';

export const Route = createFileRoute('/chat')({
  component: ChatPage,
});

function ChatPage() {
  useTitle('EXEC.AI // AVP-2026');
  const health = useQuery(healthQuery);
  const status = useArchiveStatus(health, false);

  if (status === 'waking' || status === 'offline') {
    return (
      <ArchiveStatus
        status={status}
        onRetry={() => health.refetch()}
      />
    );
  }

  if (health.isPending) {
    return <div className="h-64" />;
  }

  return <Chat />;
}
