import React from 'react';

export interface StatusMessageProps {
  pulse?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export const StatusMessage: React.FC<StatusMessageProps> = ({
  pulse = false,
  action,
  children,
}) => {
  const textClasses = pulse
    ? 'font-terminal text-xl md:text-2xl text-[#ffb000] animate-pulse'
    : 'font-terminal text-xl md:text-2xl text-[#ffb000]';

  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <p className={textClasses}>{children}</p>
      {action}
    </div>
  );
};
