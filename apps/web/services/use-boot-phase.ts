import { useSyncExternalStore } from 'react';
import { bootSequence, type BootPhase } from './boot-sequence';

export function useBootPhase(): BootPhase {
  return useSyncExternalStore(bootSequence.subscribe, bootSequence.get, bootSequence.get);
}
