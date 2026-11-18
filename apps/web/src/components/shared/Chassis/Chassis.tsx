import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { MonitorChassis } from '@/components/shared/MonitorChassis/MonitorChassis';
import { PcChassis } from '@/components/shared/PcChassis/PcChassis';
import {
  canClickDrive,
  driveReadMs,
  initialMachineState,
  nextMachineState,
  pcCaseMediaQuery,
} from '@/components/shared/Chassis/machine-state';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const Chassis: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [machineState, dispatchMachine] = useReducer(nextMachineState, undefined, () =>
    initialMachineState(prefersReducedMotion()),
  );
  const [driveBusy, setDriveBusy] = useState(false);
  const [dosFocusSignal, setDosFocusSignal] = useState(0);
  const driveLightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingBootTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashDriveLight = useCallback(() => {
    if (prefersReducedMotion()) {
      return;
    }

    if (driveLightTimer.current !== null) {
      clearTimeout(driveLightTimer.current);
    }

    setDriveBusy(true);
    driveLightTimer.current = setTimeout(() => {
      driveLightTimer.current = null;
      setDriveBusy(false);
    }, driveReadMs);
  }, []);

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

      if (driveLightTimer.current !== null) {
        clearTimeout(driveLightTimer.current);
      }
    };
  }, [cancelPendingBoot]);

  const pressPowerButton = useCallback(() => {
    cancelPendingBoot();
    dispatchMachine({ type: 'powerButtonPressed', reducedMotion: prefersReducedMotion() });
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
        driveBusy={driveBusy}
        hardDiskBusy={machineState.power === 'booting'}
        driveClickable={canClickDrive(machineState.power)}
        onDriveClick={clickDrive}
      />
    </div>
  );
};
