import React from 'react';
import { useSavedSwitch } from '@/services/use-saved-switch';
import { chassisThemes, chassisThemeStorageKey } from './chassis-theme';
import './chassis-theme-switch.css';

export const ChassisThemeSwitch: React.FC = () => {
  const { switchOn: lightChassis, toggleSwitch: toggleChassisTheme } = useSavedSwitch({
    storageKey: chassisThemeStorageKey,
    attributeName: 'data-chassis-theme',
    states: chassisThemes,
    defaultState: 'dark',
  });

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
