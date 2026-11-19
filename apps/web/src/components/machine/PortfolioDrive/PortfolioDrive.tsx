import React, { useSyncExternalStore } from 'react';
import type { DriveActivity } from '@/components/machine/Chassis/drive-activity';
import { FloppyDrive } from '@/components/machine/FloppyDrive/FloppyDrive';

export interface PortfolioDriveProps {
  activity: DriveActivity;
  diskInserted: boolean;
  clickable: boolean;
  onClick: () => void;
}

export const PortfolioDrive: React.FC<PortfolioDriveProps> = ({
  activity,
  diskInserted,
  clickable,
  onClick,
}) => {
  const busy = useSyncExternalStore(activity.subscribe, activity.isBusy);
  let diskState: 'in' | 'out' = 'out';
  let label = 'Insert portfolio disk';

  if (diskInserted) {
    diskState = 'in';
    label = 'Eject portfolio disk';
  }

  return (
    <FloppyDrive
      drive="a"
      diskState={diskState}
      busy={busy}
      label={label}
      clickable={clickable}
      onClick={onClick}
    />
  );
};
