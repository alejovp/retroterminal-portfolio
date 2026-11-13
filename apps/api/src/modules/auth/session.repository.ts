import { eq } from 'drizzle-orm';
import type { Db } from '../../db/client';
import { sessions } from '../../db/schema';

const SESSION_TTL_MS = 7 * 86_400_000;

export type SessionRepository = {
  create(): Promise<string>;
  isValid(token: string): Promise<boolean>;
  destroy(token: string): Promise<void>;
};

export function hashToken(token: string): string {
  return new Bun.CryptoHasher('sha256').update(token).digest('hex');
}

export function credentialFingerprint(passwordHash: string): string {
  return new Bun.CryptoHasher('sha256').update(passwordHash).digest('hex');
}

function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Buffer.from(bytes).toString('base64url');
}

export function createSessionRepository(
  db: Db,
  options: { now?: () => number; credentialFingerprint: string | undefined },
): SessionRepository {
  const now = options.now ?? Date.now;
  const fingerprint = options.credentialFingerprint;

  return {
    async create() {
      if (!fingerprint) {
        throw new Error('No admin credential configured');
      }

      const token = generateToken();
      const current = now();

      await db.insert(sessions).values({
        idHash: hashToken(token),
        credentialFp: fingerprint,
        expiresAt: new Date(current + SESSION_TTL_MS),
        createdAt: new Date(current),
      });

      return token;
    },
    async isValid(token) {
      const idHash = hashToken(token);
      const [row] = await db.select().from(sessions).where(eq(sessions.idHash, idHash));

      if (!row) {
        return false;
      }

      if (!fingerprint || row.credentialFp !== fingerprint || row.expiresAt.getTime() < now()) {
        await db.delete(sessions).where(eq(sessions.idHash, idHash));

        return false;
      }

      return true;
    },
    async destroy(token) {
      await db.delete(sessions).where(eq(sessions.idHash, hashToken(token)));
    },
  };
}
