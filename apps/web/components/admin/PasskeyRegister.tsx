import React, { useState } from 'react';
import { registerPasskey } from '../../services/admin';
import { errorLine } from './error-line';
import ErrorBox from './ErrorBox';

interface PasskeyRegisterProps {
    onRegistered: () => void;
    onCancel: () => void;
}

const PasskeyRegister: React.FC<PasskeyRegisterProps> = ({ onRegistered, onCancel }) => {
    const [token, setToken] = useState('');
    const [label, setLabel] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            await registerPasskey(token, label);
            onRegistered();
        } catch (err) {
            setError(errorLine(err));
            setBusy(false);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center h-[50vh] font-terminal">
            <div className="border-2 border-red-500 p-8 bg-black/90 text-red-500 shadow-[0_0_20px_rgba(255,0,0,0.3)] min-w-[300px] max-w-md w-full">
                <h2 className="text-3xl mb-4 animate-pulse text-center">RESTRICTED_AREA</h2>
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    {error && <ErrorBox message={error} />}
                    <div>
                        <label className="block text-sm mb-1 opacity-70">SETUP_TOKEN</label>
                        <input
                            type="password"
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                            className="w-full bg-red-900/10 border border-red-500 text-red-500 px-3 py-2 outline-hidden focus:bg-red-900/30 font-mono"
                            autoFocus
                        />
                    </div>
                    <div>
                        <label className="block text-sm mb-1 opacity-70">DEVICE_LABEL</label>
                        <input
                            type="text"
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            className="w-full bg-red-900/10 border border-red-500 text-red-500 px-3 py-2 outline-hidden focus:bg-red-900/30 font-mono"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy}
                        className="bg-red-500 text-black font-bold py-2 mt-2 hover:bg-red-400 transition-colors disabled:opacity-50"
                    >
                        REGISTER
                    </button>
                    <button
                        type="button"
                        onClick={onCancel}
                        className="text-xs text-red-500/70 hover:text-red-400 underline text-center"
                    >
                        CANCEL
                    </button>
                </form>
            </div>
        </div>
    );
};

export default PasskeyRegister;
