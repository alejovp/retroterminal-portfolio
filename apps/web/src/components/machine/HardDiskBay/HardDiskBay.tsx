import React from 'react';
import './hard-disk-bay.css';

export interface HardDiskBayProps {
  busy: boolean;
}

export const HardDiskBay: React.FC<HardDiskBayProps> = ({ busy }) => {
  return (
    <div
      className="pc-hard-disk"
      aria-hidden="true"
      data-busy={busy || undefined}
    >
      <div className="pc-hard-disk-top">
        HARD DISK
        <span className="pc-lamp pc-lamp-amber" />
      </div>
      <div className="pc-hard-disk-grille" />
      <div className="pc-hard-disk-capacity">40 MB</div>
    </div>
  );
};
