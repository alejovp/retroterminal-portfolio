export type SwitchStates<State extends string> = readonly [offState: State, onState: State];

export type OnOffState = 'on' | 'off';

export const onOffStates: SwitchStates<OnOffState> = ['off', 'on'];

export function loadSwitchState<State extends string>(
  storageKey: string,
  states: SwitchStates<State>,
  defaultState: State,
): State {
  try {
    const savedState = window.localStorage.getItem(storageKey);
    const knownState = states.find((state) => state === savedState);

    if (knownState) {
      return knownState;
    }
  } catch {
    return defaultState;
  }

  return defaultState;
}

export function saveSwitchState(storageKey: string, switchState: string): void {
  try {
    window.localStorage.setItem(storageKey, switchState);
  } catch {
    return;
  }
}
