import React from 'react';
import './floppy-drive.css';

export type FloppyDiskState = 'in' | 'out' | 'empty';

export interface FloppyDriveProps {
  drive: 'a' | 'b';
  diskState: FloppyDiskState;
  busy?: boolean;
  label?: string;
  clickable?: boolean;
  onClick?: () => void;
}

export const FloppyDrive: React.FC<FloppyDriveProps> = ({
  drive,
  diskState,
  busy = false,
  label,
  clickable = true,
  onClick,
}) => {
  const className = `pc-drive pc-drive-${drive}`;
  const parts = (
    <>
      <span className="pc-drive-led" />
      <span className="pc-drive-recess" />
      <span className="pc-drive-slot" />
      {diskState !== 'empty' && (
        <span className="pc-drive-disk">
          <span />
        </span>
      )}
      <span className="pc-drive-lever" />
    </>
  );

  if (onClick === undefined) {
    return (
      <div
        className={className}
        aria-hidden="true"
        data-disk={diskState}
        data-busy={busy || undefined}
      >
        {parts}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      disabled={!clickable}
      data-disk={diskState}
      data-busy={busy || undefined}
      onClick={onClick}
    >
      {parts}
    </button>
  );
};
