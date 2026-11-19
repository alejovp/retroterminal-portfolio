import React, { useLayoutEffect, useState } from 'react';
import { loadChassisTheme, saveChassisTheme, type ChassisTheme } from './chassis-theme';
import './chassis-theme-switch.css';

export const ChassisThemeSwitch: React.FC = () => {
  const [chassisTheme, setChassisTheme] = useState<ChassisTheme>(loadChassisTheme);
  const lightChassis = chassisTheme === 'light';

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-chassis-theme', chassisTheme);
  }, [chassisTheme]);

  const toggleChassisTheme = () => {
    let nextChassisTheme: ChassisTheme = 'light';

    if (lightChassis) {
      nextChassisTheme = 'dark';
    }

    saveChassisTheme(nextChassisTheme);
    setChassisTheme(nextChassisTheme);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-label="Light chassis"
      aria-checked={lightChassis}
      className="chassis-theme-switch"
      onClick={toggleChassisTheme}
    >
      <span className="chassis-label">DARK</span>
      <span
        className="chassis-theme-track"
        aria-hidden="true"
      >
        <span className="chassis-theme-knob" />
      </span>
      <span className="chassis-label">LIGHT</span>
    </button>
  );
};
