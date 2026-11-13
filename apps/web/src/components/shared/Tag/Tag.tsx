import React from 'react';

export interface TagProps {
  children: React.ReactNode;
}

export const Tag: React.FC<TagProps> = ({ children }) => {
  return (
    <span className="text-[10px] md:text-xs border border-[#ffb000]/50 px-2 py-1 bg-[#ffb000]/10">
      {children}
    </span>
  );
};
