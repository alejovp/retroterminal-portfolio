import React from 'react';
import './rotate-device-notice.css';

export const RotateDeviceNotice: React.FC = () => {
  return (
    <div className="rotate-device-notice fixed inset-0 flex-col items-center justify-center gap-4 bg-[#0a0806] p-6 text-center">
      <p
        className="font-terminal text-5xl text-[#ffb000]"
        aria-hidden="true"
      >
        ↻
      </p>
      <p className="font-terminal text-4xl text-[#ffb000] tracking-wider">ROTATE_DEVICE</p>
      <p className="font-prime text-sm text-[#ffb000]/80">
        This computer only runs in portrait mode.
      </p>
    </div>
  );
};
