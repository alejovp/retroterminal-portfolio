import { useLayoutEffect, useState } from 'react';
import { loadSwitchState, saveSwitchState, type SwitchState } from './saved-switch';

export interface SavedSwitchOptions {
  storageKey: string;
  attributeName: string;
  defaultState: SwitchState;
}

export function useSavedSwitch({ storageKey, attributeName, defaultState }: SavedSwitchOptions) {
  const [switchState, setSwitchState] = useState<SwitchState>(() =>
    loadSwitchState(storageKey, defaultState),
  );
  const switchOn = switchState === 'on';

  useLayoutEffect(() => {
    document.documentElement.setAttribute(attributeName, switchState);
  }, [attributeName, switchState]);

  const toggleSwitch = () => {
    let nextSwitchState: SwitchState = 'on';

    if (switchOn) {
      nextSwitchState = 'off';
    }

    saveSwitchState(storageKey, nextSwitchState);
    setSwitchState(nextSwitchState);
  };

  return { switchState, switchOn, toggleSwitch };
}
