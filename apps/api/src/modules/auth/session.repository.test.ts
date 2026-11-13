import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../db/test-db';
import { sessions } from '../../db/schema';
import { createSessionRepository, credentialFingerprint, hashToken } from './session.repository';

const DAY = 86_400_000;
const FP = credentialFingerprint('$argon2id$hash-a');

describe('session repository', () => {
  test('create stores only the token hash', async () => {
    const db = await createTestDb();
    const store = createSessionRepository(db, { credentialFingerprint: FP });
    const token = await store.create();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const rows = await db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.idHash).toBe(hashToken(token));
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(await store.isValid(token)).toBe(true);
  });

  test('rejects unknown tokens', async () => {
    const store = createSessionRepository(await createTestDb(), { credentialFingerprint: FP });
    expect(await store.isValid('nope')).toBe(false);
  });

  test('expires after 7 days and removes the row', async () => {
    const db = await createTestDb();
    let t = 1_000_000;
    const store = createSessionRepository(db, { now: () => t, credentialFingerprint: FP });
    const token = await store.create();
    t += 7 * DAY;
    expect(await store.isValid(token)).toBe(true);
    t += 1;
    expect(await store.isValid(token)).toBe(false);
    const rows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.idHash, hashToken(token)));
    expect(rows).toHaveLength(0);
  });

  test('destroy invalidates the session', async () => {
    const store = createSessionRepository(await createTestDb(), { credentialFingerprint: FP });
    const token = await store.create();
    await store.destroy(token);
    expect(await store.isValid(token)).toBe(false);
  });

  test('the fingerprint is the hex SHA-256 of the password hash', () => {
    expect(FP).toBe(new Bun.CryptoHasher('sha256').update('$argon2id$hash-a').digest('hex'));
    expect(FP).not.toContain('hash-a');
  });

  test('a session created under hash A is invalid under hash B and its row is deleted', async () => {
    const db = await createTestDb();
    const token = await createSessionRepository(db, { credentialFingerprint: FP }).create();
    const rows = await db.select().from(sessions);
    expect(rows[0]!.credentialFp).toBe(FP);
    const rotated = createSessionRepository(db, {
      credentialFingerprint: credentialFingerprint('$argon2id$hash-b'),
    });
    expect(await rotated.isValid(token)).toBe(false);
    expect(await db.select().from(sessions)).toHaveLength(0);
  });

  test('with no credential configured no session is valid and none can be created', async () => {
    const db = await createTestDb();
    const token = await createSessionRepository(db, { credentialFingerprint: FP }).create();
    const none = createSessionRepository(db, { credentialFingerprint: undefined });
    expect(await none.isValid(token)).toBe(false);
    await expect(none.create()).rejects.toThrow();
  });
});
