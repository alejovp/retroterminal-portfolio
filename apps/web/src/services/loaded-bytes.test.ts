import { describe, expect, mock, test } from 'bun:test';
import {
  formatMemorySize,
  sumDecodedBytes,
  watchLoadedBytes,
  type PerformanceSource,
  type SizedEntry,
} from './loaded-bytes';

function createFakeSource(initialEntries: SizedEntry[]) {
  let deliverEntries: (entries: SizedEntry[]) => void = () => undefined;
  const disconnect = mock(() => undefined);

  const source: PerformanceSource = {
    readInitialEntries: () => initialEntries,
    observeResources: (onEntries) => {
      deliverEntries = onEntries;

      return disconnect;
    },
  };

  return {
    source,
    disconnect,
    deliver: (entries: SizedEntry[]) => deliverEntries(entries),
  };
}

describe('formatMemorySize', () => {
  test('shows a placeholder when nothing was measured', () => {
    expect(formatMemorySize(0)).toBe('--KB');
  });

  test('shows at least 1KB for any positive size', () => {
    expect(formatMemorySize(300)).toBe('1KB');
  });

  test('shows whole kilobytes below one megabyte', () => {
    expect(formatMemorySize(412 * 1024)).toBe('412KB');
  });

  test('switches to megabytes instead of showing 1024KB', () => {
    expect(formatMemorySize(1024 * 1024 - 1)).toBe('1.0MB');
  });

  test('shows megabytes with one decimal', () => {
    expect(formatMemorySize(1.25 * 1024 * 1024)).toBe('1.3MB');
  });
});

describe('sumDecodedBytes', () => {
  test('adds the decoded size of every entry', () => {
    expect(
      sumDecodedBytes([{ decodedBodySize: 100 }, { decodedBodySize: 0 }, { decodedBodySize: 50 }]),
    ).toBe(150);
  });

  test('treats an entry without a decoded size as zero', () => {
    const entryWithoutSize = {} as SizedEntry;

    expect(sumDecodedBytes([{ decodedBodySize: 100 }, entryWithoutSize])).toBe(100);
  });
});

describe('watchLoadedBytes', () => {
  test('reports the initial total and then the running total', () => {
    const fake = createFakeSource([{ decodedBodySize: 1000 }]);
    const reportedTotals: number[] = [];

    watchLoadedBytes((bytes) => reportedTotals.push(bytes), fake.source);
    fake.deliver([{ decodedBodySize: 200 }, { decodedBodySize: 300 }]);
    fake.deliver([{ decodedBodySize: 500 }]);

    expect(reportedTotals).toEqual([1000, 1500, 2000]);
  });

  test('stops reporting and disconnects once stopped', () => {
    const fake = createFakeSource([{ decodedBodySize: 1000 }]);
    const reportedTotals: number[] = [];

    const stopWatching = watchLoadedBytes((bytes) => reportedTotals.push(bytes), fake.source);

    stopWatching();
    fake.deliver([{ decodedBodySize: 500 }]);

    expect(reportedTotals).toEqual([1000]);
    expect(fake.disconnect).toHaveBeenCalledTimes(1);
  });

  test('reports only the initial total when resources cannot be observed', () => {
    const reportedTotals: number[] = [];
    const sourceWithoutObserver: PerformanceSource = {
      readInitialEntries: () => [{ decodedBodySize: 700 }],
      observeResources: () => null,
    };

    const stopWatching = watchLoadedBytes(
      (bytes) => reportedTotals.push(bytes),
      sourceWithoutObserver,
    );

    expect(() => stopWatching()).not.toThrow();
    expect(reportedTotals).toEqual([700]);
  });
});
