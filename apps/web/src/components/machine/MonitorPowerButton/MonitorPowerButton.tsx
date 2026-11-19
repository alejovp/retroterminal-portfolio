import React from 'react';
import type { ScreenPower } from '@/components/machine/Chassis/screen-power';
import './monitor-power-button.css';

export interface MonitorPowerButtonProps {
  power: ScreenPower;
  onPress: () => void;
}

export const MonitorPowerButton: React.FC<MonitorPowerButtonProps> = ({ power, onPress }) => {
  const poweredOn = power !== 'off' && power !== 'powering-on';
  let lightClassName =
    'w-2 h-2 md:w-3 md:h-3 rounded-full bg-[#ff3300] shadow-[0_0_8px_#ff3300] animate-pulse relative z-10 border border-[#800]';
  let label = 'Power off';

  if (!poweredOn) {
    lightClassName =
      'w-2 h-2 md:w-3 md:h-3 rounded-full bg-[#3a0d00] relative z-10 border border-[#400]';
    label = 'Power on';
  }

  return (
    <button
      type="button"
      aria-label={label}
      className="monitor-power-button relative flex items-center gap-2 p-2 -m-2 min-w-8 min-h-8 cursor-pointer"
      onClick={onPress}
    >
      <span className={lightClassName}></span>
      <span
        className="monitor-power-key"
        data-testid="monitor-power-key"
      />
      <span className="chassis-label">PWR</span>
    </button>
  );
};
