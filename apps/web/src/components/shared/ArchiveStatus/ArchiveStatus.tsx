import React from 'react';
import { Button } from '@/components/shared/Button/Button';
import { StatusMessage } from '@/components/shared/StatusMessage/StatusMessage';

interface ArchiveStatusProps {
  status: 'waking' | 'offline';
  onRetry: () => void;
}

export const ArchiveStatus: React.FC<ArchiveStatusProps> = ({ status, onRetry }) => {
  if (status === 'waking') {
    return <StatusMessage pulse>{'>'} WAKING UP ARCHIVE SERVICE...</StatusMessage>;
  }

  const retryButton = (
    <Button
      variant="outlined"
      onClick={onRetry}
    >
      {'>'} RETRY
    </Button>
  );

  return <StatusMessage action={retryButton}>ERR: ARCHIVE_OFFLINE.</StatusMessage>;
};
