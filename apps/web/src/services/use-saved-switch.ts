import { useLayoutEffect, useState } from 'react';
import { loadSwitchState, saveSwitchState, type SwitchStates } from './saved-switch';

export interface SavedSwitchOptions<State extends string> {
  storageKey: string;
  attributeName: string;
  states: SwitchStates<State>;
  defaultState: State;
}

export function useSavedSwitch<State extends string>({
  storageKey,
  attributeName,
  states,
  defaultState,
}: SavedSwitchOptions<State>) {
  const [offState, onState] = states;
  const [switchState, setSwitchState] = useState<State>(() =>
    loadSwitchState(storageKey, states, defaultState),
  );
  const switchOn = switchState === onState;

  useLayoutEffect(() => {
    document.documentElement.setAttribute(attributeName, switchState);
  }, [attributeName, switchState]);

  const toggleSwitch = () => {
    let nextSwitchState = onState;

    if (switchOn) {
      nextSwitchState = offState;
    }

    saveSwitchState(storageKey, nextSwitchState);
    setSwitchState(nextSwitchState);
  };

  return { switchState, switchOn, toggleSwitch };
}
