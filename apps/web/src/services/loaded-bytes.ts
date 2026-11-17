export type SizedEntry = { decodedBodySize: number };

export type PerformanceSource = {
  readInitialEntries: () => SizedEntry[];
  observeResources: (onEntries: (entries: SizedEntry[]) => void) => (() => void) | null;
};

const bytesPerKilobyte = 1024;

export function sumDecodedBytes(entries: SizedEntry[]): number {
  let total = 0;

  for (const entry of entries) {
    if (typeof entry.decodedBodySize === 'number' && entry.decodedBodySize > 0) {
      total += entry.decodedBodySize;
    }
  }

  return total;
}

export function formatMemorySize(bytes: number): string {
  if (bytes <= 0) {
    return '--KB';
  }

  const kilobytes = Math.max(1, Math.round(bytes / bytesPerKilobyte));

  if (kilobytes < bytesPerKilobyte) {
    return `${kilobytes}KB`;
  }

  return `${(bytes / bytesPerKilobyte / bytesPerKilobyte).toFixed(1)}MB`;
}

export const browserPerformanceSource: PerformanceSource = {
  readInitialEntries: () => {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
      return [];
    }

    return performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  },
  observeResources: (onEntries) => {
    if (typeof PerformanceObserver === 'undefined') {
      return null;
    }

    try {
      const resourceObserver = new PerformanceObserver((entryList) => {
        onEntries(entryList.getEntries() as PerformanceResourceTiming[]);
      });

      resourceObserver.observe({ type: 'resource', buffered: true });

      return () => resourceObserver.disconnect();
    } catch {
      return null;
    }
  },
};

export function watchLoadedBytes(
  onChange: (bytes: number) => void,
  source: PerformanceSource = browserPerformanceSource,
): () => void {
  let loadedBytes = sumDecodedBytes(source.readInitialEntries());
  let watching = true;

  onChange(loadedBytes);

  const stopObserving = source.observeResources((entries) => {
    if (!watching) {
      return;
    }

    loadedBytes += sumDecodedBytes(entries);
    onChange(loadedBytes);
  });

  return () => {
    watching = false;

    if (stopObserving !== null) {
      stopObserving();
    }
  };
}
