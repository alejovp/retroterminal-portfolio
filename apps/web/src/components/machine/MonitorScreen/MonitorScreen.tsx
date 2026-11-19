import React, { useEffect } from 'react';
import { BootScreen } from '@/components/shared/BootScreen/BootScreen';
import { CurvedGrid } from '@/components/shared/CurvedGrid/CurvedGrid';
import { DosPrompt } from '@/components/shared/DosPrompt/DosPrompt';
import type {
  BootKind,
  ComputerPower,
  DosStart,
  Program,
} from '@/components/machine/Chassis/machine-state';
import { powerOffMs, powerOnMs, type ScreenPower } from '@/components/machine/Chassis/screen-power';
import { buildCrtGlassPath, crtGlassShapeId } from './crt-glass-path';
import './monitor-screen.css';

const powerAnimationNames = new Set(['screen-power-off', 'screen-power-on']);
const fallbackExtraMs = 300;
const crtGlassPath = buildCrtGlassPath();

export interface MonitorScreenProps {
  power: ScreenPower;
  program: Program;
  bootKind: BootKind;
  computer: ComputerPower;
  dosStart: DosStart;
  diskInserted: boolean;
  dosFocusSignal: number;
  onPowerAnimationFinished: () => void;
  onBootFinished: () => void;
  onDriveRead: () => void;
  onBootPortfolio: () => void;
  children: React.ReactNode;
}

function fallbackDelayFor(power: ScreenPower): number | null {
  if (power === 'powering-off') {
    return powerOffMs + fallbackExtraMs;
  }

  if (power === 'powering-on') {
    return powerOnMs + fallbackExtraMs;
  }

  return null;
}

export const MonitorScreen: React.FC<MonitorScreenProps> = ({
  power,
  program,
  bootKind,
  computer,
  dosStart,
  diskInserted,
  dosFocusSignal,
  onPowerAnimationFinished,
  onBootFinished,
  onDriveRead,
  onBootPortfolio,
  children,
}) => {
  const computerOff = computer === 'off';
  const contentHidden = computerOff || power === 'booting' || power === 'off' || program === 'dos';
  const dosVisible = !computerOff && program === 'dos' && power !== 'booting' && power !== 'off';
  const noSignalVisible = computerOff && power !== 'off';
  const gridVisible = !computerOff && power !== 'off';

  useEffect(() => {
    const fallbackDelay = fallbackDelayFor(power);

    if (fallbackDelay === null) {
      return;
    }

    const timer = setTimeout(onPowerAnimationFinished, fallbackDelay);

    return () => clearTimeout(timer);
  }, [power, onPowerAnimationFinished]);

  const handleAnimationEnd = (event: React.AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (!powerAnimationNames.has(event.animationName)) {
      return;
    }

    onPowerAnimationFinished();
  };

  let contentClassName = 'relative z-10 w-full h-full flex flex-col crt-flicker';

  if (contentHidden) {
    contentClassName = `${contentClassName} screen-content-hidden`;
  }

  return (
    /* SCREEN APERTURE */
    <div
      className="relative flex-1 bg-[#0a0806] overflow-clip shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] monitor-aperture"
      data-power={power}
      data-boot={bootKind}
    >
      <svg
        className="screen-glass-shape"
        aria-hidden="true"
      >
        <clipPath
          id={crtGlassShapeId}
          clipPathUnits="objectBoundingBox"
        >
          <path d={crtGlassPath} />
        </clipPath>
      </svg>

      <div
        className="screen-picture absolute inset-0"
        onAnimationEnd={handleAnimationEnd}
      >
        {/* Background grid */}
        {gridVisible && <CurvedGrid />}

        {/* CONTENT LAYER */}
        <div
          className={contentClassName}
          data-screen-content
          inert={contentHidden}
          aria-hidden={contentHidden || undefined}
        >
          {children}
        </div>

        {power === 'booting' && (
          <BootScreen
            onFinished={onBootFinished}
            diskInserted={diskInserted}
          />
        )}

        {noSignalVisible && (
          <div
            className="screen-no-signal"
            role="status"
          >
            NO SIGNAL
          </div>
        )}

        {dosVisible && (
          <DosPrompt
            diskInserted={diskInserted}
            startsWithDiskError={dosStart === 'disk-error'}
            focusSignal={dosFocusSignal}
            onDriveRead={onDriveRead}
            onBoot={onBootPortfolio}
          />
        )}
      </div>

      <div
        className="screen-power-line"
        aria-hidden="true"
      />

      {/* SCREEN GLASS EFFECTS */}
      <div className="screen-glass absolute inset-0 pointer-events-none z-40 rounded-[inherit]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.6)_100%)]"></div>
        <div className="scanline"></div>
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 bg-[length:100%_4px,6px_100%] pointer-events-none"></div>
        <div className="screen-glass-rim"></div>
      </div>
    </div>
  );
};
