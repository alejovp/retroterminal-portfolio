import React from 'react';
import type { DriveActivity } from '@/components/machine/Chassis/drive-activity';
import { ChassisThemeSwitch } from '@/components/machine/ChassisThemeSwitch/ChassisThemeSwitch';
import { FloppyDrive } from '@/components/machine/FloppyDrive/FloppyDrive';
import { HardDiskBay } from '@/components/machine/HardDiskBay/HardDiskBay';
import { PcFrontPanel } from '@/components/machine/PcFrontPanel/PcFrontPanel';
import { PortfolioDrive } from '@/components/machine/PortfolioDrive/PortfolioDrive';
import '@/components/machine/Chassis/chassis-shell.css';
import './pc-chassis.css';

export interface PcChassisProps {
  diskInserted: boolean;
  driveActivity: DriveActivity;
  hardDiskBusy: boolean;
  driveClickable: boolean;
  alwaysVisible?: boolean;
  onDriveClick: () => void;
}

export const PcChassis: React.FC<PcChassisProps> = ({
  diskInserted,
  driveActivity,
  hardDiskBusy,
  driveClickable,
  alwaysVisible = false,
  onDriveClick,
}) => {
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

      <PcFrontPanel />

      <div className="pc-drive-cage">
        <HardDiskBay busy={hardDiskBusy} />
        <PortfolioDrive
          activity={driveActivity}
          diskInserted={diskInserted}
          clickable={driveClickable}
          onClick={onDriveClick}
        />
        <FloppyDrive
          drive="b"
          diskState="empty"
        />
      </div>

      <div className="pc-ventilation">
        <ChassisThemeSwitch />
      </div>
    </aside>
  );
};
