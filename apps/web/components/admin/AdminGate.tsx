import React, { useEffect, useState } from 'react';
import type { SessionState } from '@portfolio/shared/content-types';
import { getSession, logout } from '../../services/admin';
import { loadWithStatus, LoadStatus } from '../../services/load-state';
import ArchiveStatus from '../ArchiveStatus';
import { errorLine, isUnauthorized } from './error-line';
import ErrorBox from './ErrorBox';
import PasskeyLogin from './PasskeyLogin';
import PasskeyRegister from './PasskeyRegister';
import ContentEditor from './ContentEditor';

type View = 'login' | 'register' | 'editor';

const AdminGate: React.FC = () => {
    const [status, setStatus] = useState<LoadStatus | 'done'>('loading');
    const [attempt, setAttempt] = useState(0);
    const [canRegister, setCanRegister] = useState(false);
    const [view, setView] = useState<View>('login');
    const [logoutError, setLogoutError] = useState('');

    useEffect(() => {
        let active = true;
        let offline = false;
        setStatus('loading');
        loadWithStatus<SessionState>(getSession, (s) => {
            if (s === 'offline') offline = true;
            if (active) setStatus(s);
        }).then((session) => {
            if (!active || offline || !session) return;
            setCanRegister(session.canRegister);
            setView(session.authenticated ? 'editor' : 'login');
            setStatus('done');
        });
        return () => {
            active = false;
        };
    }, [attempt]);

    const handleLogout = async () => {
        setLogoutError('');
        try {
            await logout();
            setView('login');
        } catch (err) {
            if (isUnauthorized(err)) {
                setView('login');
            } else {
                setLogoutError(errorLine(err));
            }
        }
    };

    if (status === 'loading') {
        return <div className="h-64" />;
    }

    if (status === 'waking' || status === 'offline') {
        return <ArchiveStatus status={status} onRetry={() => setAttempt((n) => n + 1)} />;
    }

    if (view === 'register') {
        return <PasskeyRegister onRegistered={() => setView('editor')} onCancel={() => setView('login')} />;
    }

    if (view === 'login') {
        return (
            <PasskeyLogin
                canRegister={canRegister}
                onAuthenticated={() => setView('editor')}
                onRegister={() => setView('register')}
            />
        );
    }

    return (
        <div className="relative">
            <div className="absolute top-0 right-0 -mt-2 flex items-center gap-4">
                <button onClick={handleLogout} className="text-xs text-red-500 hover:text-red-400 border border-red-500 px-2 py-1 bg-red-900/10">
                    [TERMINATE_SESSION]
                </button>
            </div>
            {logoutError && (
                <div className="pt-8">
                    <ErrorBox message={logoutError} />
                </div>
            )}
            <ContentEditor onUnauthorized={() => setView('login')} />
        </div>
    );
};

export default AdminGate;
