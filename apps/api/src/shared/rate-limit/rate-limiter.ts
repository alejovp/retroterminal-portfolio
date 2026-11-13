export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export type RateLimiter = {
  check(key: string): RateLimitResult;
  size(): number;
};

export type RateLimitWindow = { ms: number; max: number };

const DEFAULT_WINDOWS: RateLimitWindow[] = [
  { ms: 60_000, max: 10 },
  { ms: 86_400_000, max: 60 },
];

export function createRateLimiter(
  options: { now?: () => number; windows?: RateLimitWindow[] } = {},
): RateLimiter {
  const now = options.now ?? Date.now;
  const windows = options.windows ?? DEFAULT_WINDOWS;
  const longestWindowMs = Math.max(...windows.map((window) => window.ms));
  const hitsByKey = new Map<string, number[]>();

  function pruneExpiredHits(currentTime: number) {
    for (const [key, timestamps] of hitsByKey) {
      const freshTimestamps = timestamps.filter(
        (timestamp) => currentTime - timestamp < longestWindowMs,
      );

      if (freshTimestamps.length === 0) {
        hitsByKey.delete(key);
      } else if (freshTimestamps.length !== timestamps.length) {
        hitsByKey.set(key, freshTimestamps);
      }
    }
  }

  function check(key: string): RateLimitResult {
    const currentTime = now();
    pruneExpiredHits(currentTime);

    const timestamps = hitsByKey.get(key) ?? [];
    let retryAfterMs = 0;

    for (const window of windows) {
      const hitsInWindow = timestamps.filter((timestamp) => currentTime - timestamp < window.ms);

      if (hitsInWindow.length >= window.max) {
        const oldestCountedHit = hitsInWindow[hitsInWindow.length - window.max]!;
        retryAfterMs = Math.max(retryAfterMs, oldestCountedHit + window.ms - currentTime);
      }
    }

    if (retryAfterMs > 0) {
      return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    }

    timestamps.push(currentTime);
    hitsByKey.set(key, timestamps);

    return { ok: true };
  }

  function size() {
    return hitsByKey.size;
  }

  return { check, size };
}
