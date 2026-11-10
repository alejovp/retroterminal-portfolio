import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../db/test-db';
import { sessions } from '../db/schema';
import { createSessionStore, hashToken } from './sessions';

const DAY = 86_400_000;

describe('session store', () => {
  test('create stores only the token hash', async () => {
    const db = await createTestDb();
    const store = createSessionStore(db);
    const token = await store.create();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const rows = await db.select().from(sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.idHash).toBe(hashToken(token));
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(await store.isValid(token)).toBe(true);
  });

  test('rejects unknown tokens', async () => {
    const store = createSessionStore(await createTestDb());
    expect(await store.isValid('nope')).toBe(false);
  });

  test('expires after 7 days and removes the row', async () => {
    const db = await createTestDb();
    let t = 1_000_000;
    const store = createSessionStore(db, { now: () => t });
    const token = await store.create();
    t += 7 * DAY;
    expect(await store.isValid(token)).toBe(true);
    t += 1;
    expect(await store.isValid(token)).toBe(false);
    const rows = await db.select().from(sessions).where(eq(sessions.idHash, hashToken(token)));
    expect(rows).toHaveLength(0);
  });

  test('destroy invalidates the session', async () => {
    const store = createSessionStore(await createTestDb());
    const token = await store.create();
    await store.destroy(token);
    expect(await store.isValid(token)).toBe(false);
  });
});
