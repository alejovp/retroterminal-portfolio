import React from 'react';

const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
    <div className="text-xs bg-red-900/50 p-2 border border-red-500 text-red-500 text-center font-mono break-words">
        {message}
    </div>
);

export default ErrorBox;
