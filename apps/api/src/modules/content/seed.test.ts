import { describe, expect, test } from 'bun:test';
import { createTestDb } from '../../db/test-db';
import { about } from '../../db/schema';
import { createContentRepository } from './content.repository';
import { seedContent } from './seed';

describe('seedContent', () => {
  test('seeds an empty database then skips', async () => {
    const db = await createTestDb();
    const repo = createContentRepository(db);
    expect(await seedContent(db)).toBe('seeded');
    expect(await repo.listProjects()).toHaveLength(3);
    expect(await repo.getAbout()).not.toBeNull();
    expect(await seedContent(db)).toBe('skipped');
    expect(await repo.listProjects()).toHaveLength(3);
  });

  test('skips when only about exists', async () => {
    const db = await createTestDb();
    await db.insert(about).values({ id: 1, bio: ['b'], skills: ['s'] });
    expect(await seedContent(db)).toBe('skipped');
    expect(await createContentRepository(db).listProjects()).toHaveLength(0);
  });
});
