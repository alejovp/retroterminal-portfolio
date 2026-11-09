export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export type RateLimiter = {
  check(key: string): RateLimitResult;
  size(): number;
};

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export function createRateLimiter(
  opts: { now?: () => number; perMinute?: number; perDay?: number } = {},
): RateLimiter {
  const now = opts.now ?? Date.now;
  const perMinute = opts.perMinute ?? 10;
  const perDay = opts.perDay ?? 60;
  const hits = new Map<string, number[]>();

  function prune(current: number) {
    for (const [key, stamps] of hits) {
      const fresh = stamps.filter((ts) => current - ts < DAY_MS);
      if (fresh.length === 0) hits.delete(key);
      else if (fresh.length !== stamps.length) hits.set(key, fresh);
    }
  }

  return {
    check(key) {
      const current = now();
      prune(current);
      const stamps = hits.get(key) ?? [];
      const inMinute = stamps.filter((ts) => current - ts < MINUTE_MS);
      let retryMs = 0;
      if (inMinute.length >= perMinute) {
        const oldest = inMinute[inMinute.length - perMinute]!;
        retryMs = Math.max(retryMs, oldest + MINUTE_MS - current);
      }
      if (stamps.length >= perDay) {
        const oldest = stamps[stamps.length - perDay]!;
        retryMs = Math.max(retryMs, oldest + DAY_MS - current);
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
