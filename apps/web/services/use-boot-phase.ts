import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bootPhase, nextBootStepAt, type BootPhase } from './boot-sequence';
import { healthQuery } from './queries';

export function useBootPhase(): BootPhase {
  const { isSuccess, dataUpdatedAt } = useQuery(healthQuery);
  const [mountedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  const input = { healthAt: isSuccess ? dataUpdatedAt : null, mountedAt, now };
  const next = nextBootStepAt(input);

  useEffect(() => {
    if (next === null) {
      return;
    }
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()));
    return () => clearTimeout(timer);
  }, [next]);

  return bootPhase(input);
}
