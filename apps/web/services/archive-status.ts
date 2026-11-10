export type ArchiveState = 'none' | 'waking' | 'offline' | 'empty';

export const WAKING_AFTER_MS = 800;

export function archiveStatus(input: {
  isPending: boolean;
  isError: boolean;
  isEmpty: boolean;
  pendingForMs: number;
}): ArchiveState {
  if (input.isError) return 'offline';
  if (input.isPending) return input.pendingForMs >= WAKING_AFTER_MS ? 'waking' : 'none';
  return input.isEmpty ? 'empty' : 'none';
}
