import { describe, expect, test } from 'bun:test';
import { about, projects, sessions } from './schema';
import { createTestDb } from './test-db';

describe('schema', () => {
  test('project defaults', async () => {
    const db = await createTestDb();
    const [row] = await db
      .insert(projects)
      .values({ title: 'T', description: 'D', year: '2025' })
      .returning();
    expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(row.tags).toEqual([]);
    expect(row.sortOrder).toBe(0);
    expect(row.link).toBeNull();
  });

  test('about only accepts id 1', async () => {
    const db = await createTestDb();
    await expect(
      Promise.resolve(db.insert(about).values({ id: 2, bio: ['a'], skills: ['b'] })),
    ).rejects.toThrow();
    await db.insert(about).values({ id: 1, bio: ['a'], skills: ['b'] });
  });

  test('session ids are unique', async () => {
    const db = await createTestDb();
    const values = { idHash: 'abc', credentialFp: 'fp', expiresAt: new Date(Date.now() + 1000) };
    await db.insert(sessions).values(values);
    await expect(Promise.resolve(db.insert(sessions).values(values))).rejects.toThrow();
  });
});
