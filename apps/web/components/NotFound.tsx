import React from 'react';
import { Link } from '@tanstack/react-router';
import { useTitle } from '../services/use-title';

const NotFound: React.FC = () => {
    useTitle('AVP-2026');

    return (
        <div className="flex flex-col items-center justify-center h-64 gap-6 font-terminal text-[#ffb000]">
            <div className="text-xl md:text-2xl">ERR: 404 // PATH_NOT_FOUND</div>
            <Link
                to="/"
                className="border border-[#ffb000] px-4 py-1 text-base md:text-lg hover:bg-[#ffb000] hover:text-[#1a1815] transition-colors"
            >
                {'>'} RETURN_TO_ROOT
            </Link>
        </div>
    );
};

export default NotFound;
