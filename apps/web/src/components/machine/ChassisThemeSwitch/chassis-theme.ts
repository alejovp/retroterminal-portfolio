export type ChassisTheme = 'dark' | 'light';

export const chassisThemeStorageKey = 'chassis-theme';

export function loadChassisTheme(): ChassisTheme {
  try {
    if (window.localStorage.getItem(chassisThemeStorageKey) === 'dark') {
      return 'dark';
    }
  } catch {
    return 'light';
  }

  return 'light';
}

export function saveChassisTheme(chassisTheme: ChassisTheme): void {
  try {
    window.localStorage.setItem(chassisThemeStorageKey, chassisTheme);
  } catch {
    return;
  }
}
