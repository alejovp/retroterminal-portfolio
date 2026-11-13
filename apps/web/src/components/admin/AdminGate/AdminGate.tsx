import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logout } from '@/services/admin';
import { handleAdminError, markLoggedOut } from '@/services/admin-cache';
import { sessionQuery } from '@/services/queries';
import { useArchiveStatus } from '@/services/use-archive-status';
import { ArchiveStatus } from '@/components/shared/ArchiveStatus/ArchiveStatus';
import { Alert } from '@/components/shared/Alert/Alert';
import { Button } from '@/components/shared/Button/Button';
import { PasswordLogin } from '@/components/admin/PasswordLogin/PasswordLogin';
import { ContentEditor } from '@/components/admin/ContentEditor/ContentEditor';

export const AdminGate: React.FC = () => {
  const queryClient = useQueryClient();
  const session = useQuery(sessionQuery);
  const status = useArchiveStatus(session, false);
  const [logoutError, setLogoutError] = useState('');

  const logoutMutation = useMutation({
    mutationFn: logout,
    onMutate: () => setLogoutError(''),
    onSuccess: () => markLoggedOut(queryClient),
    onError: (error) => setLogoutError(handleAdminError(queryClient, error)),
  });

  if (status === 'waking' || status === 'offline') {
    return (
      <ArchiveStatus
        status={status}
        onRetry={() => session.refetch()}
      />
    );
  }

  if (session.isPending) {
    return <div className="h-64" />;
  }

  if (!session.data?.authenticated) {
    return <PasswordLogin />;
  }

  return (
    <div className="relative">
      <div className="absolute top-0 right-0 -mt-2 flex items-center gap-4">
        <Button
          variant="outlined"
          color="danger"
          size="sm"
          onClick={() => logoutMutation.mutate()}
          disabled={logoutMutation.isPending}
        >
          LOGOUT
        </Button>
      </div>
      {logoutError && (
        <div className="pt-8">
          <Alert tone="error">{logoutError}</Alert>
        </div>
      )}
      <ContentEditor />
    </div>
  );
};
