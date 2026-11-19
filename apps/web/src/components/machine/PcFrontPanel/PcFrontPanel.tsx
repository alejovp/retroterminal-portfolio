import React from 'react';
import type { ComputerPower } from '@/components/machine/Chassis/machine-state';
import './pc-front-panel.css';

export interface PcFrontPanelProps {
  computer: ComputerPower;
  resetEnabled: boolean;
  onPowerPress: () => void;
  onResetPress: () => void;
}

export const PcFrontPanel: React.FC<PcFrontPanelProps> = ({
  computer,
  resetEnabled,
  onPowerPress,
  onResetPress,
}) => {
  const pressResetWhenEnabled = () => {
    if (!resetEnabled) {
      return;
    }

    onResetPress();
  };

  return (
    <div
      className="pc-controls"
      data-power={computer}
    >
      <div className="pc-switches">
        <div className="pc-power-group">
          <span
            className="pc-lamp pc-lamp-green"
            aria-hidden="true"
          />
          <span className="pc-button-cell">
            <button
              type="button"
              className="pc-power-button"
              aria-label="Computer power"
              aria-pressed={computer === 'on'}
              onClick={onPowerPress}
            />
            <span
              className="chassis-label"
              aria-hidden="true"
            >
              PWR
            </span>
          </span>
        </div>
        <span className="pc-button-cell">
          <button
            type="button"
            className="pc-button"
            aria-label="Reset"
            aria-disabled={!resetEnabled}
            onClick={pressResetWhenEnabled}
          />
          <span
            className="chassis-label"
            aria-hidden="true"
          >
            RESET
          </span>
        </span>
      </div>
      <div
        className="pc-jacks"
        aria-hidden="true"
      >
        <span className="pc-button-cell">
          <span className="pc-jack" />
          <span className="chassis-label">PHONES</span>
        </span>
        <span className="pc-button-cell">
          <span className="pc-jack" />
          <span className="chassis-label">MIC</span>
        </span>
      </div>
    </div>
  );
};
