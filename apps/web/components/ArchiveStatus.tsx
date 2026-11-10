import React from 'react';

interface ArchiveStatusProps {
    status: 'waking' | 'offline';
    onRetry: () => void;
}

const ArchiveStatus: React.FC<ArchiveStatusProps> = ({ status, onRetry }) => {
    if (status === 'waking') {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="font-terminal text-xl md:text-2xl animate-pulse text-[#ffb000]">
                    {'>'} WAKING UP ARCHIVE SERVICE...
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="font-terminal text-xl md:text-2xl text-[#ffb000]">
                ERR: ARCHIVE_OFFLINE.
            </div>
            <button
                type="button"
                onClick={onRetry}
                className="border border-dashed border-[#ffb000] px-4 py-2 hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors font-terminal text-base md:text-lg text-[#ffb000]"
            >
                {'>'} RETRY
            </button>
        </div>
    );
};

export default ArchiveStatus;
