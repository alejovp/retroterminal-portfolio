import React from 'react';
import { onOffStates } from '@/services/saved-switch';
import { useSavedSwitch } from '@/services/use-saved-switch';
import { scrollEffectsStorageKey } from './scroll-effects';
import './scroll-effects-switch.css';

export const ScrollEffectsSwitch: React.FC = () => {
  const {
    switchState: lightState,
    switchOn: effectsOn,
    toggleSwitch: toggleScrollEffects,
  } = useSavedSwitch({
    storageKey: scrollEffectsStorageKey,
    attributeName: 'data-scroll-effects',
    states: onOffStates,
    defaultState: 'on',
  });

  let lightClassName = 'w-1.5 h-1.5 md:w-2 md:h-2 bg-[#33ff66] shadow-[0_0_4px_#33ff66]';

  if (!effectsOn) {
    lightClassName = 'w-1.5 h-1.5 md:w-2 md:h-2 border border-[#ffb000]/60';
  }

  return (
    <button
      type="button"
      aria-label="Scroll animations"
      aria-pressed={effectsOn}
      className="scroll-effects-switch items-center gap-1.5 leading-[inherit] text-inherit hover:text-[#ffb000] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ffb000] cursor-pointer"
      onClick={toggleScrollEffects}
    >
      SCROLL_FX
      <span
        className={lightClassName}
        data-light={lightState}
        aria-hidden="true"
      ></span>
    </button>
  );
};
