import React from 'react';

export const StatusSeparator: React.FC<{ className?: string }> = ({ className }) => {
  const classes = ['text-[#ffb000]'];

  if (className) {
    classes.push(className);
  }

  return (
    <span
      className={classes.join(' ')}
      aria-hidden="true"
    >
      |
    </span>
  );
};
