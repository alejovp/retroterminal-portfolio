import React from 'react';
import { useTitle } from '@/services/use-title';
import { Button } from '@/components/shared/Button/Button';
import { StatusMessage } from '@/components/shared/StatusMessage/StatusMessage';

export const NotFound: React.FC = () => {
  useTitle('AVP-2026');

  const homeButton = (
    <Button
      to="/"
      variant="outlined"
    >
      {'>'} RETURN_TO_ROOT
    </Button>
  );

  return <StatusMessage action={homeButton}>ERR: 404 // PATH_NOT_FOUND</StatusMessage>;
};
