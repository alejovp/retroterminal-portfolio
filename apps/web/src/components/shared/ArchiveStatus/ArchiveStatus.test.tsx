import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { ArchiveStatus } from './ArchiveStatus';

describe('ArchiveStatus', () => {
  test('waking shows the wake-up line without a retry button', () => {
    render(
      <ArchiveStatus
        status="waking"
        onRetry={() => {}}
      />,
    );

    expect(screen.getByText(/WAKING UP ARCHIVE SERVICE/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('offline shows the error line and retries on click', async () => {
    const onRetry = mock(() => {});
    const { user } = render(
      <ArchiveStatus
        status="offline"
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText('ERR: ARCHIVE_OFFLINE.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /RETRY/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
