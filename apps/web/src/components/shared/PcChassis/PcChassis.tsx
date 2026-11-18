import React from 'react';
import '@/components/shared/Chassis/chassis-shell.css';
import './pc-chassis.css';

export interface PcChassisProps {
  diskInserted: boolean;
  driveBusy: boolean;
  hardDiskBusy: boolean;
  driveClickable: boolean;
  alwaysVisible?: boolean;
  onDriveClick: () => void;
}

export const PcChassis: React.FC<PcChassisProps> = ({
  diskInserted,
  driveBusy,
  hardDiskBusy,
  driveClickable,
  alwaysVisible = false,
  onDriveClick,
}) => {
  let diskState = 'out';
  let driveLabel = 'Insert portfolio disk';

  if (diskInserted) {
    diskState = 'in';
    driveLabel = 'Eject portfolio disk';
  }

  return (
    <aside
      className="pc-chassis chassis-shell"
      aria-label="PC case"
      data-always-visible={alwaysVisible || undefined}
    >
      <div
        className="chassis-noise"
        aria-hidden="true"
      />
      <div
        className="chassis-bevel"
        aria-hidden="true"
      />

      <div
        className="pc-controls"
        aria-hidden="true"
      >
        <div className="pc-power-group">
          <span className="pc-lamp pc-lamp-green" />
          <span className="pc-button-cell">
            <span className="pc-power-button" />
            <span className="pc-label">PWR</span>
          </span>
        </div>
        <div className="pc-jacks">
          <span className="pc-button-cell">
            <span className="pc-jack" />
            <span className="pc-label">PHONES</span>
          </span>
          <span className="pc-button-cell">
            <span className="pc-jack" />
            <span className="pc-label">MIC</span>
          </span>
        </div>
        <div className="pc-panel-group">
          <div className="pc-buttons-row">
            <span className="pc-button-cell">
              <span className="pc-button" />
              <span className="pc-label">RESET</span>
            </span>
            <span className="pc-turbo-switch">
              <span className="pc-lamp pc-lamp-amber" />
              <span className="pc-button-cell">
                <span className="pc-button" />
                <span className="pc-label">TURBO</span>
              </span>
            </span>
          </div>
          <div className="pc-lamps-row">
            <span className="pc-lamp pc-lamp-amber pc-hdd-lamp" />
            <span className="pc-label">HDD</span>
          </div>
        </div>
      </div>

      <div className="pc-drive-cage">
        <div
          className="pc-hard-disk"
          aria-hidden="true"
          data-busy={hardDiskBusy || undefined}
        >
          <div className="pc-hard-disk-top">
            HARD DISK
            <span className="pc-lamp pc-lamp-amber" />
          </div>
          <div className="pc-hard-disk-grille" />
          <div className="pc-hard-disk-capacity">40 MB</div>
        </div>

        <button
          type="button"
          className="pc-drive pc-drive-a"
          aria-label={driveLabel}
          disabled={!driveClickable}
          data-disk={diskState}
          data-busy={driveBusy || undefined}
          onClick={onDriveClick}
        >
          <span className="pc-drive-led" />
          <span className="pc-drive-recess" />
          <span className="pc-drive-slot" />
          <span className="pc-drive-disk">
            <span />
          </span>
          <span className="pc-drive-lever" />
        </button>

        <div
          className="pc-drive pc-drive-b"
          aria-hidden="true"
          data-disk="empty"
        >
          <span className="pc-drive-led" />
          <span className="pc-drive-recess" />
          <span className="pc-drive-slot" />
          <span className="pc-drive-lever" />
        </div>
      </div>

      <div
        className="pc-ventilation"
        aria-hidden="true"
      />
      <div
        className="pc-badge pc-label"
        aria-hidden="true"
      >
        AVP-2026
      </div>
    </aside>
  );
};
