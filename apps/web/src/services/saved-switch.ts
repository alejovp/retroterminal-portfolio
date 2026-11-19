export type SwitchState = 'on' | 'off';

export function loadSwitchState(storageKey: string, defaultState: SwitchState): SwitchState {
  try {
    const savedState = window.localStorage.getItem(storageKey);

    if (savedState === 'on' || savedState === 'off') {
      return savedState;
    }
  } catch {
    return defaultState;
  }

  return defaultState;
}

export function saveSwitchState(storageKey: string, switchState: SwitchState): void {
  try {
    window.localStorage.setItem(storageKey, switchState);
  } catch {
    return;
  }
}
