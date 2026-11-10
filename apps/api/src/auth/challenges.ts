export type ChallengeEntry = { challenge: string; label?: string };

export type ChallengeStore = {
  put(entry: ChallengeEntry): string;
  take(id: string): ChallengeEntry | null;
};

export function createChallengeStore(
  opts: { now?: () => number; ttlMs?: number } = {},
): ChallengeStore {
  const now = opts.now ?? Date.now;
  const ttlMs = opts.ttlMs ?? 5 * 60_000;
  const entries = new Map<string, { entry: ChallengeEntry; expiresAt: number }>();

  function prune(current: number) {
    for (const [id, item] of entries) {
      if (item.expiresAt < current) entries.delete(id);
    }
  }

  return {
    put(entry) {
      const current = now();
      prune(current);
      const id = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
      entries.set(id, { entry, expiresAt: current + ttlMs });
      return id;
    },
    take(id) {
      const item = entries.get(id);
      if (!item) return null;
      entries.delete(id);
      return item.expiresAt < now() ? null : item.entry;
    },
  };
}
