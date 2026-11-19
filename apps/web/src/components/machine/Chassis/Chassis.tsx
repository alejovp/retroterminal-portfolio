import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { MonitorChassis } from '@/components/machine/MonitorChassis/MonitorChassis';
import { PcChassis } from '@/components/machine/PcChassis/PcChassis';
import '@/components/machine/Chassis/full-view.css';
import { createDriveActivity } from '@/components/machine/Chassis/drive-activity';
import {
  canClickDrive,
  canReset,
  driveReadMs,
  initialMachineState,
  nextMachineState,
  pcCaseMediaQuery,
} from '@/components/machine/Chassis/machine-state';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const Chassis: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [machineState, dispatchMachine] = useReducer(nextMachineState, undefined, () =>
    initialMachineState(prefersReducedMotion()),
  );
  const [driveActivity] = useState(() => createDriveActivity(driveReadMs));
  const [dosFocusSignal, setDosFocusSignal] = useState(0);
  const pendingBootTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashDriveLight = useCallback(() => {
    if (prefersReducedMotion()) {
      return;
    }

    driveActivity.flash();
  }, [driveActivity]);

  const cancelPendingBoot = useCallback(() => {
    if (pendingBootTimer.current === null) {
      return;
    }

    clearTimeout(pendingBootTimer.current);
    pendingBootTimer.current = null;
  }, []);

  useEffect(() => {
    const caseQuery = window.matchMedia(pcCaseMediaQuery);
    const handleCaseChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        return;
      }

      cancelPendingBoot();
      dispatchMachine({ type: 'caseHidden' });
    };

    caseQuery.addEventListener('change', handleCaseChange);

    return () => caseQuery.removeEventListener('change', handleCaseChange);
  }, [cancelPendingBoot]);

  useEffect(() => {
    return () => {
      cancelPendingBoot();
      driveActivity.dispose();
    };
  }, [cancelPendingBoot, driveActivity]);

  const pressPowerButton = useCallback(() => {
    cancelPendingBoot();
    dispatchMachine({ type: 'powerButtonPressed', reducedMotion: prefersReducedMotion() });
  }, [cancelPendingBoot]);

  const pressComputerPower = useCallback(() => {
    cancelPendingBoot();
    dispatchMachine({ type: 'casePowerPressed', reducedMotion: prefersReducedMotion() });
  }, [cancelPendingBoot]);

  const pressReset = useCallback(() => {
    cancelPendingBoot();
    dispatchMachine({ type: 'resetPressed', reducedMotion: prefersReducedMotion() });
  }, [cancelPendingBoot]);

  const finishPowerAnimation = useCallback(() => {
    dispatchMachine({ type: 'animationFinished' });
  }, []);

  const finishBoot = useCallback(() => {
    dispatchMachine({ type: 'bootFinished' });
  }, []);

  const bootPortfolio = useCallback(() => {
    cancelPendingBoot();

    if (prefersReducedMotion()) {
      dispatchMachine({ type: 'portfolioBooted', reducedMotion: true });

      return;
    }

    flashDriveLight();
    pendingBootTimer.current = setTimeout(() => {
      pendingBootTimer.current = null;
      dispatchMachine({ type: 'portfolioBooted', reducedMotion: false });
    }, driveReadMs);
  }, [cancelPendingBoot, flashDriveLight]);

  const clickDrive = () => {
    if (!canClickDrive(machineState.power)) {
      return;
    }

    cancelPendingBoot();
    dispatchMachine({ type: 'driveClicked' });

    if (machineState.computer === 'off') {
      return;
    }

    if (machineState.diskInserted) {
      flashDriveLight();
    }

    if (machineState.program === 'dos') {
      setDosFocusSignal((signal) => signal + 1);
    }
  };

  return (
    <div className="w-full h-dvh bg-[#050505] flex justify-center gap-3 md:p-2 overflow-clip">
      <MonitorChassis
        power={machineState.power}
        program={machineState.program}
        bootKind={machineState.bootKind}
        computer={machineState.computer}
        dosStart={machineState.dosStart}
        diskInserted={machineState.diskInserted}
        dosFocusSignal={dosFocusSignal}
        onPowerButtonPressed={pressPowerButton}
        onPowerAnimationFinished={finishPowerAnimation}
        onBootFinished={finishBoot}
        onDriveRead={flashDriveLight}
        onBootPortfolio={bootPortfolio}
      >
        {children}
      </MonitorChassis>

      <PcChassis
        diskInserted={machineState.diskInserted}
        driveActivity={driveActivity}
        hardDiskBusy={machineState.power === 'booting'}
        driveClickable={canClickDrive(machineState.power)}
        computer={machineState.computer}
        resetEnabled={canReset(machineState)}
        onDriveClick={clickDrive}
        onComputerPowerPress={pressComputerPower}
        onResetPress={pressReset}
      />
    </div>
  );
};
