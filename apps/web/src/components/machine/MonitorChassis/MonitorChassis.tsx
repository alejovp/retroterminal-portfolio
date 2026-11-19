import React from 'react';
import type {
  BootKind,
  ComputerPower,
  DosStart,
  Program,
} from '@/components/machine/Chassis/machine-state';
import type { ScreenPower } from '@/components/machine/Chassis/screen-power';
import { MonitorPowerButton } from '@/components/machine/MonitorPowerButton/MonitorPowerButton';
import { MonitorScreen } from '@/components/machine/MonitorScreen/MonitorScreen';
import '@/components/machine/Chassis/chassis-shell.css';
import './monitor-chassis.css';

export interface MonitorChassisProps {
  power: ScreenPower;
  program: Program;
  bootKind: BootKind;
  computer: ComputerPower;
  dosStart: DosStart;
  diskInserted: boolean;
  dosFocusSignal: number;
  onPowerButtonPressed: () => void;
  onPowerAnimationFinished: () => void;
  onBootFinished: () => void;
  onDriveRead: () => void;
  onBootPortfolio: () => void;
  children: React.ReactNode;
}

export const MonitorChassis: React.FC<MonitorChassisProps> = ({
  power,
  program,
  bootKind,
  computer,
  dosStart,
  diskInserted,
  dosFocusSignal,
  onPowerButtonPressed,
  onPowerAnimationFinished,
  onBootFinished,
  onDriveRead,
  onBootPortfolio,
  children,
}) => {
  return (
    <>
      {/* MONITOR CHASSIS */}
      <div className="monitor-chassis chassis-shell flex flex-col">
        {/* Chassis Texture & Lighting */}
        <div className="chassis-noise"></div>
        <div className="chassis-bevel"></div>

        <div className="monitor-screen-recess">
          <MonitorScreen
            power={power}
            program={program}
            bootKind={bootKind}
            computer={computer}
            dosStart={dosStart}
            diskInserted={diskInserted}
            dosFocusSignal={dosFocusSignal}
            onPowerAnimationFinished={onPowerAnimationFinished}
            onBootFinished={onBootFinished}
            onDriveRead={onDriveRead}
            onBootPortfolio={onBootPortfolio}
          >
            {children}
          </MonitorScreen>
        </div>

        <div className="monitor-chin">
          <div className="monitor-badge">
            <div className="monitor-badge-rule w-16 h-0.5 mt-1"></div>
            <div className="chassis-label">AVP-2026</div>
          </div>

          {/* CHASSIS CHIN CONTROLS */}
          <div className="monitor-chin-controls">
            <MonitorPowerButton
              power={power}
              onPress={onPowerButtonPressed}
            />
          </div>
        </div>
      </div>
    </>
  );
};
