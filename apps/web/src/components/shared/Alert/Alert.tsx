import React from 'react';

export type AlertTone = 'error' | 'success';

export interface AlertProps {
  tone: AlertTone;
  children: React.ReactNode;
}

const TONE_CLASSES: Record<AlertTone, string> = {
  error: 'bg-red-900/50 border-red-500 text-red-500',
  success: 'bg-green-500/20 border-green-500 text-green-400',
};

export const Alert: React.FC<AlertProps> = ({ tone, children }) => {
  const role = tone === 'error' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`p-2 border font-mono text-xs md:text-sm break-words ${TONE_CLASSES[tone]}`}
    >
      {children}
    </div>
  );
};
