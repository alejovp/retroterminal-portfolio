import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginWithPassword } from '../../services/admin';
import { markLoggedIn } from '../../services/admin-cache';
import { loginErrorLine } from './error-line';
import ErrorBox from './ErrorBox';

const PasswordLogin: React.FC = () => {
    const queryClient = useQueryClient();
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const login = useMutation({
        mutationFn: loginWithPassword,
        onMutate: () => setError(''),
        onSuccess: () => markLoggedIn(queryClient),
        onError: (err) => setError(loginErrorLine(err)),
        onSettled: () => setPassword(''),
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        login.mutate(password);
    };

    return (
        <div className="flex flex-col items-center justify-center h-[50vh] font-terminal">
            <div className="border-2 border-red-500 p-8 bg-black/90 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)] min-w-[300px] max-w-md w-full">
                <h2 className="text-3xl mb-4 animate-pulse text-center">RESTRICTED_AREA</h2>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error && <ErrorBox message={error} />}
                    <div>
                        <label htmlFor="admin-password" className="block text-sm mb-1 opacity-70">
                            SECURITY_KEY (PASSWORD)
                        </label>
                        <input
                            id="admin-password"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            maxLength={256}
                            className="w-full bg-red-900/10 border border-red-500 text-red-500 px-3 py-2 outline-hidden focus:bg-red-900/30 font-mono"
                            autoFocus
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={login.isPending || password.length === 0}
                        className="bg-red-500 text-black font-bold py-2 mt-2 hover:bg-red-400 transition-colors disabled:opacity-50"
                    >
                        AUTHENTICATE
                    </button>
                </form>
            </div>
        </div>
    );
};

export default PasswordLogin;
