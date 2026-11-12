import { setupDom } from '../../../../tests/dom';
import { describe, expect, mock, test } from 'bun:test';
import { render } from '@testing-library/react';
import { setupUser } from '../../../../tests/render';
import { ArchiveStatus } from './ArchiveStatus';

setupDom();

describe('ArchiveStatus', () => {
  test('waking shows the wake-up line without a retry button', () => {
    const { getByText, queryByRole } = render(
      <ArchiveStatus
        status="waking"
        onRetry={() => {}}
      />,
    );

    expect(getByText(/WAKING UP ARCHIVE SERVICE/)).toBeInTheDocument();
    expect(queryByRole('button')).not.toBeInTheDocument();
  });

  test('offline shows the error line and retries on click', async () => {
    const onRetry = mock(() => {});
    const { getByText, getByRole } = render(
      <ArchiveStatus
        status="offline"
        onRetry={onRetry}
      />,
    );

    expect(getByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
    await setupUser().click(getByRole('button', { name: /RETRY/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
