import React from 'react';
import { formatMemorySize } from '@/services/loaded-bytes';
import { useLoadedBytes } from '@/services/use-loaded-bytes';

export const MemoryReadout: React.FC = () => {
  const loadedBytes = useLoadedBytes();

  return <span>MEM: {formatMemorySize(loadedBytes)}</span>;
};
