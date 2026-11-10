import { useEffect, useState } from 'react';
import { archiveStatus, WAKING_AFTER_MS, type ArchiveState } from './archive-status';

export function useArchiveStatus(
  query: { isPending: boolean; isError: boolean },
  isEmpty: boolean,
): ArchiveState {
  const [pendingSince, setPendingSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!query.isPending) {
      setPendingSince(null);
      return;
    }
    const started = Date.now();
    setPendingSince(started);
    setNow(started);
    const timer = setTimeout(() => setNow(Date.now()), WAKING_AFTER_MS);
    return () => clearTimeout(timer);
  }, [query.isPending]);

  return archiveStatus({
    isPending: query.isPending,
    isError: query.isError,
    isEmpty,
    pendingForMs: pendingSince === null ? 0 : now - pendingSince,
  });
}
