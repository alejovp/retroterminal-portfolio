import React, { Suspense, lazy, useEffect, useReducer } from 'react';
import { BootScreen } from '@/components/shared/BootScreen/BootScreen';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary/ErrorBoundary';
import {
  initialScreenPower,
  nextScreenPower,
  powerOffMs,
  powerOnMs,
  type ScreenPower,
} from './screen-power';
import './monitor-chassis.css';

const ThreeScene = lazy(async () => {
  const sceneModule = await import('@/components/shared/ThreeScene/ThreeScene');

  return { default: sceneModule.ThreeScene };
});

const powerAnimationNames = new Set(['screen-power-off', 'screen-power-on']);
const fallbackExtraMs = 300;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

export const MonitorChassis: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [power, dispatchPower] = useReducer(nextScreenPower, undefined, () =>
    initialScreenPower(prefersReducedMotion()),
  );
  const contentHidden = power === 'booting' || power === 'off';
  const poweredOn = power !== 'off' && power !== 'powering-on';

  useEffect(() => {
    const fallbackDelay = fallbackDelayFor(power);

    if (fallbackDelay === null) {
      return;
    }

    const timer = setTimeout(() => dispatchPower({ type: 'animationFinished' }), fallbackDelay);

    return () => clearTimeout(timer);
  }, [power]);

  const handleAnimationEnd = (event: React.AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (!powerAnimationNames.has(event.animationName)) {
      return;
    }

    dispatchPower({ type: 'animationFinished' });
  };

  const pressPowerButton = () => {
    dispatchPower({ type: 'powerButtonPressed', reducedMotion: prefersReducedMotion() });
  };

  let contentClassName = 'relative z-10 w-full h-full flex flex-col crt-flicker';

  if (contentHidden) {
    contentClassName = `${contentClassName} screen-content-hidden`;
  }

  let powerLightClassName =
    'w-2 h-2 md:w-3 md:h-3 rounded-full bg-[#ff3300] shadow-[0_0_8px_#ff3300] animate-pulse relative z-10 border border-[#800]';

  if (!poweredOn) {
    powerLightClassName =
      'w-2 h-2 md:w-3 md:h-3 rounded-full bg-[#3a0d00] relative z-10 border border-[#400]';
  }

  let powerButtonLabel = 'Power off';

  if (!poweredOn) {
    powerButtonLabel = 'Power on';
  }

  return (
    <div className="w-full h-dvh bg-[#050505] flex items-center justify-center md:p-2 overflow-hidden">
      {/* MONITOR CHASSIS */}
      <div className="relative w-full h-full bg-[#222] md:rounded-[40px] shadow-[0_0_0_2px_#111,0_20px_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden">
        {/* Chassis Texture & Lighting */}
        <div className="absolute inset-0 pointer-events-none opacity-20 bg-[url('/noise.svg')] mix-blend-overlay"></div>
        <div className="absolute inset-0 pointer-events-none shadow-[inset_2px_2px_5px_rgba(255,255,255,0.1),inset_-2px_-2px_10px_rgba(0,0,0,0.5)] rounded-[inherit]"></div>

        {/* SCREEN APERTURE */}
        <div
          className="relative flex-1 mx-3 mt-3 mb-14 md:mx-12 md:mt-12 md:mb-20 bg-[#0a0806] rounded-[20px] md:rounded-[32px] overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] border-[4px] border-[#151515]"
          data-power={power}
        >
          <div
            className="screen-picture absolute inset-0"
            onAnimationEnd={handleAnimationEnd}
          >
            {/* 3D Background */}
            {power !== 'off' && (
              <ErrorBoundary fallback={null}>
                <Suspense fallback={null}>
                  <ThreeScene />
                </Suspense>
              </ErrorBoundary>
            )}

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
              <BootScreen onFinished={() => dispatchPower({ type: 'bootFinished' })} />
            )}
          </div>

          <div
            className="screen-power-line"
            aria-hidden="true"
          />

          {/* SCREEN GLASS EFFECTS */}
          <div className="absolute inset-0 pointer-events-none z-40 rounded-[inherit]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_50%,rgba(0,0,0,0.6)_100%)]"></div>
            <div className="scanline"></div>
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-10 bg-[length:100%_4px,6px_100%] pointer-events-none"></div>
            <div className="absolute top-0 right-0 w-[80%] h-[60%] bg-gradient-to-b from-white/[0.03] to-transparent rounded-bl-[100%] blur-2xl transform skew-x-12"></div>
          </div>
        </div>

        {/* CHASSIS CHIN CONTROLS */}
        <div className="absolute bottom-5 right-8 md:bottom-8 md:right-16 z-50 flex items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <div className="w-8 h-1 bg-[#111] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]"></div>
            <span className="text-[6px] text-[#444] font-bold tracking-widest">BRT</span>
          </div>
          <div className="h-6 w-px bg-[#333]"></div>
          <button
            type="button"
            aria-label={powerButtonLabel}
            className="relative flex items-center gap-2 p-2 -m-2 min-w-8 min-h-8 cursor-pointer"
            onClick={pressPowerButton}
          >
            <span className={powerLightClassName}></span>
            <span className="text-[8px] md:text-[10px] text-[#666] font-sans font-bold tracking-[0.2em] drop-shadow-[0_1px_0_rgba(255,255,255,0.1)]">
              PWR
            </span>
          </button>
        </div>

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 md:bottom-8 z-50">
          <div className="flex flex-col items-center">
            <div className="w-16 h-0.5 bg-[#1a1a1a] mt-1"></div>
            <div className="text-[#555] text-[10px] md:text-sm font-bold font-sans tracking-[0.4em] drop-shadow-[0_1px_0_rgba(255,255,255,0.1)] shadow-black">
              AVP-2026
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
