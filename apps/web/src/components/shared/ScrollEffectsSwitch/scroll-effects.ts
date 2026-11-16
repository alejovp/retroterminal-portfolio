export type ScrollEffects = 'on' | 'off';

export const scrollEffectsStorageKey = 'scroll-effects';

export function loadScrollEffects(): ScrollEffects {
  try {
    if (window.localStorage.getItem(scrollEffectsStorageKey) === 'off') {
      return 'off';
    }
  } catch {
    return 'on';
  }

  return 'on';
}

export function saveScrollEffects(scrollEffects: ScrollEffects): void {
  try {
    window.localStorage.setItem(scrollEffectsStorageKey, scrollEffects);
  } catch {
    return;
  }
}
