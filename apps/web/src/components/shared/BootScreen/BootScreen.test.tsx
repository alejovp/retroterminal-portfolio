import { createTestQueryClient, render, screen, stubFetch, waitFor } from '@tests/test-utils';
import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { queryKeys } from '@/services/queries';
import { BootScreen } from './BootScreen';

const fastTimings = { lineIntervalMs: 5, archiveTimeoutMs: 80, finishDelayMs: 5 };
const slowTimings = { lineIntervalMs: 5_000, archiveTimeoutMs: 60_000, finishDelayMs: 5_000 };

function queryClientWithHealthyArchive() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.health, true);

  return queryClient;
}

async function queryClientWithFailedArchive() {
  const queryClient = createTestQueryClient();

  queryClient.setQueryDefaults(queryKeys.health, { retryOnMount: false });

  await queryClient
    .fetchQuery({ queryKey: queryKeys.health, queryFn: () => Promise.reject(new Error('down')) })
    .catch(() => undefined);

  return queryClient;
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('BootScreen', () => {
  test('announces itself to screen readers', () => {
    render(
      <BootScreen
        onFinished={() => {}}
        {...slowTimings}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Starting up');
  });

  test('prints the BIOS lines in order', async () => {
    const { container } = render(
      <BootScreen
        onFinished={() => {}}
        {...fastTimings}
      />,
    );

    await screen.findByText('DISPLAY ............ AMBER CRT OK');

    const lines = Array.from(container.querySelectorAll('.boot-line')).map(
      (line) => line.textContent,
    );

    expect(lines.slice(0, 3)).toEqual([
      'AVP-2026 SYSTEM BIOS v1.0',
      'MEMORY TEST ........ 64K OK',
      'DISPLAY ............ AMBER CRT OK',
    ]);
  });

  test('ends on BOOTING PORTFOLIO with the disk in', async () => {
    render(
      <BootScreen
        onFinished={() => {}}
        {...fastTimings}
      />,
      { queryClient: queryClientWithHealthyArchive() },
    );

    expect(await screen.findByText('BOOTING PORTFOLIO_')).toBeInTheDocument();
  });

  test('leaves out the BOOTING PORTFOLIO line with the disk out', async () => {
    const onFinished = mock(() => {});

    render(
      <BootScreen
        onFinished={onFinished}
        diskInserted={false}
        {...fastTimings}
      />,
      { queryClient: queryClientWithHealthyArchive() },
    );

    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));

    expect(screen.getByText('ARCHIVE SERVICE .... OK')).toBeInTheDocument();
    expect(screen.queryByText('BOOTING PORTFOLIO_')).toBeNull();
  });

  test('shows OK when the archive answers', async () => {
    const onFinished = mock(() => {});

    render(
      <BootScreen
        onFinished={onFinished}
        {...fastTimings}
      />,
      {
        queryClient: queryClientWithHealthyArchive(),
      },
    );

    expect(await screen.findByText('ARCHIVE SERVICE .... OK')).toBeInTheDocument();
    expect(await screen.findByText('BOOTING PORTFOLIO_')).toBeInTheDocument();
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
  });

  test('shows STILL WAKING when the archive does not answer in time', async () => {
    const onFinished = mock(() => {});

    render(
      <BootScreen
        onFinished={onFinished}
        {...fastTimings}
      />,
    );

    expect(await screen.findByText('ARCHIVE SERVICE .... STILL WAKING')).toBeInTheDocument();
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
  });

  test('shows STILL WAKING when the archive check fails', async () => {
    render(
      <BootScreen
        onFinished={() => {}}
        {...fastTimings}
        archiveTimeoutMs={60_000}
      />,
      {
        queryClient: await queryClientWithFailedArchive(),
      },
    );

    expect(await screen.findByText('ARCHIVE SERVICE .... STILL WAKING')).toBeInTheDocument();
  });

  test('finishes at once on a click', async () => {
    const onFinished = mock(() => {});
    const { user } = render(
      <BootScreen
        onFinished={onFinished}
        {...slowTimings}
      />,
    );

    await user.click(screen.getByRole('status'));

    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  test('finishes at once on a key press', async () => {
    const onFinished = mock(() => {});
    const { user } = render(
      <BootScreen
        onFinished={onFinished}
        {...slowTimings}
      />,
    );

    await user.keyboard('a');

    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  test('does not finish on Tab or modifier keys', async () => {
    const onFinished = mock(() => {});
    const { user } = render(
      <BootScreen
        onFinished={onFinished}
        {...slowTimings}
      />,
    );

    await user.keyboard('{Tab}{Shift}{Control}{Alt}{Meta}');

    expect(onFinished).not.toHaveBeenCalled();
  });

  test('finishes right after the cap when the archive answer comes late', async () => {
    const onFinished = mock(() => {});
    const startedAt = Date.now();

    render(
      <BootScreen
        onFinished={onFinished}
        lineIntervalMs={100}
        archiveTimeoutMs={400}
        finishDelayMs={10}
      />,
    );

    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1), { timeout: 2000 });

    expect(Date.now() - startedAt).toBeLessThan(480);
  });
});
