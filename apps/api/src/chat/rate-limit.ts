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
  opts: { now?: () => number; windows?: RateLimitWindow[] } = {},
): RateLimiter {
  const now = opts.now ?? Date.now;
  const windows = opts.windows ?? DEFAULT_WINDOWS;
  const longest = Math.max(...windows.map((window) => window.ms));
  const hits = new Map<string, number[]>();

  function prune(current: number) {
    for (const [key, stamps] of hits) {
      const fresh = stamps.filter((ts) => current - ts < longest);
      if (fresh.length === 0) {
        hits.delete(key);
      } else if (fresh.length !== stamps.length) {
        hits.set(key, fresh);
      }
    }
  }

  return {
    check(key) {
      const current = now();
      prune(current);
      const stamps = hits.get(key) ?? [];
      let retryMs = 0;
      for (const window of windows) {
        const inWindow = stamps.filter((ts) => current - ts < window.ms);
        if (inWindow.length >= window.max) {
          const oldest = inWindow[inWindow.length - window.max]!;
          retryMs = Math.max(retryMs, oldest + window.ms - current);
        }
      }
      if (retryMs > 0) {
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)) };
      }
      stamps.push(current);
      hits.set(key, stamps);
      return { ok: true };
    },
    size() {
      return hits.size;
    },
  };
}
