import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logout } from '../../services/admin';
import { handleAdminError, markLoggedOut } from '../../services/admin-cache';
import { sessionQuery } from '../../services/queries';
import { useArchiveStatus } from '../../services/use-archive-status';
import ArchiveStatus from '../ArchiveStatus';
import ErrorBox from './ErrorBox';
import PasswordLogin from './PasswordLogin';
import ContentEditor from './ContentEditor';

const AdminGate: React.FC = () => {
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
        return <ArchiveStatus status={status} onRetry={() => session.refetch()} />;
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
                <button
                    onClick={() => logoutMutation.mutate()}
                    disabled={logoutMutation.isPending}
                    className="text-xs text-red-500 hover:text-red-400 border border-red-500 px-2 py-1 bg-red-900/10"
                >
                    LOGOUT
                </button>
            </div>
            {logoutError && (
                <div className="pt-8">
                    <ErrorBox message={logoutError} />
                </div>
            )}
            <ContentEditor />
        </div>
    );
};

export default AdminGate;
