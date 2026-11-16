import React, { useLayoutEffect, useState } from 'react';
import { loadScrollEffects, saveScrollEffects, type ScrollEffects } from './scroll-effects';
import './scroll-effects-switch.css';

export const ScrollEffectsSwitch: React.FC = () => {
  const [scrollEffects, setScrollEffects] = useState<ScrollEffects>(loadScrollEffects);
  const effectsOn = scrollEffects === 'on';

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-scroll-effects', scrollEffects);
  }, [scrollEffects]);

  const toggleScrollEffects = () => {
    let nextScrollEffects: ScrollEffects = 'on';

    if (effectsOn) {
      nextScrollEffects = 'off';
    }

    saveScrollEffects(nextScrollEffects);
    setScrollEffects(nextScrollEffects);
  };

  let lightState = 'on';
  let lightClassName = 'w-1.5 h-1.5 md:w-2 md:h-2 bg-[#33ff66] shadow-[0_0_4px_#33ff66]';

  if (!effectsOn) {
    lightState = 'off';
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
