export type ChassisTheme = 'dark' | 'light';

export const chassisThemeStorageKey = 'chassis-theme';

export function loadChassisTheme(): ChassisTheme {
  try {
    if (window.localStorage.getItem(chassisThemeStorageKey) === 'light') {
      return 'light';
    }
  } catch {
    return 'dark';
  }

  return 'dark';
}

export function saveChassisTheme(chassisTheme: ChassisTheme): void {
  try {
    window.localStorage.setItem(chassisThemeStorageKey, chassisTheme);
  } catch {
    return;
  }
}
