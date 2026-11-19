import type { SwitchStates } from '@/services/saved-switch';

export type ChassisTheme = 'dark' | 'light';

export const chassisThemeStorageKey = 'chassis-theme';

export const chassisThemes: SwitchStates<ChassisTheme> = ['dark', 'light'];
