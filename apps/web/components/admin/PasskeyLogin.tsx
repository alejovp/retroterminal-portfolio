import React, { useState } from 'react';
import { loginWithPasskey } from '../../services/admin';
import { errorLine } from './error-line';
import ErrorBox from './ErrorBox';

interface PasskeyLoginProps {
    canRegister: boolean;
    onAuthenticated: () => void;
    onRegister: () => void;
}

const PasskeyLogin: React.FC<PasskeyLoginProps> = ({ canRegister, onAuthenticated, onRegister }) => {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const handleLogin = async () => {
        setError('');
        setBusy(true);
        try {
            await loginWithPasskey();
            onAuthenticated();
        } catch (err) {
            setError(errorLine(err));
            setBusy(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center h-[50vh] font-terminal">
            <div className="border-2 border-red-500 p-8 bg-black/90 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)] min-w-[300px] max-w-md w-full">
                <h2 className="text-3xl mb-4 animate-pulse text-center">RESTRICTED_AREA</h2>
                <div className="flex flex-col gap-4">
                    {error && <ErrorBox message={error} />}
                    <button
                        type="button"
                        onClick={handleLogin}
                        disabled={busy}
                        className="bg-red-500 text-black font-bold py-2 mt-2 hover:bg-red-400 transition-colors disabled:opacity-50"
                    >
                        AUTHENTICATE
                    </button>
                    {canRegister && (
                        <button
                            type="button"
                            onClick={onRegister}
                            className="text-xs text-red-500/70 hover:text-red-400 underline text-center"
                        >
                            REGISTER_PASSKEY
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PasskeyLogin;
