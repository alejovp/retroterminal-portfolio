import { useEffect, useState } from 'react';
import { watchLoadedBytes } from './loaded-bytes';

export function useLoadedBytes(): number {
  const [loadedBytes, setLoadedBytes] = useState(0);

  useEffect(() => watchLoadedBytes(setLoadedBytes), []);

  return loadedBytes;
}
