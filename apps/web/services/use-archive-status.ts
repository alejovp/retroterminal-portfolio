import { useEffect, useState } from 'react';
import { archiveStatus, WAKING_AFTER_MS, type ArchiveState } from './archive-status';

export function useArchiveStatus(
  query: { isPending: boolean; isError: boolean; data: unknown },
  isEmpty: boolean,
): ArchiveState {
  const [overdue, setOverdue] = useState(false);

  useEffect(() => {
    if (!query.isPending) {
      return;
    }
    const timer = setTimeout(() => setOverdue(true), WAKING_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setOverdue(false);
    };
  }, [query.isPending]);

  return archiveStatus({
    isPending: query.isPending,
    isError: query.isError,
    isEmpty,
    hasData: query.data !== undefined,
    pendingForMs: overdue ? WAKING_AFTER_MS : 0,
  });
}
