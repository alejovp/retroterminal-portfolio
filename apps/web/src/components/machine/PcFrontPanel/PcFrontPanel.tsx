import React from 'react';
import './pc-front-panel.css';

export const PcFrontPanel: React.FC = () => {
  return (
    <div
      className="pc-controls"
      aria-hidden="true"
    >
      <div className="pc-switches">
        <div className="pc-power-group">
          <span className="pc-lamp pc-lamp-green" />
          <span className="pc-button-cell">
            <span className="pc-power-button" />
            <span className="chassis-label">PWR</span>
          </span>
        </div>
        <span className="pc-button-cell">
          <span className="pc-button" />
          <span className="chassis-label">RESET</span>
        </span>
      </div>
      <div className="pc-jacks">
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
