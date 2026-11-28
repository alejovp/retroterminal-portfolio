import { describe, expect, test } from 'bun:test';
import { createTestDb } from '../../db/test-db';
import { projects, about } from '../../db/schema';
import { createContentRepository } from './content.repository';

const input = (title: string, sortOrder: number) => ({
  title,
  description: `${title} description`,
  tags: ['a', 'b'],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function setup() {
  return createContentRepository(await createTestDb());
}

describe('projects', () => {
  test('lists by sortOrder asc then createdAt desc', async () => {
    const repo = await setup();
    await repo.createProject(input('one', 1));
    await sleep(5);
    await repo.createProject(input('zero-old', 0));
    await sleep(5);
    await repo.createProject(input('zero-new', 0));
    const titles = (await repo.listProjects()).map((p) => p.title);
    expect(titles).toEqual(['zero-new', 'zero-old', 'one']);
  });

  test('createProject returns the stored project', async () => {
    const repo = await setup();
    const created = await repo.createProject({
      ...input('x', 2),
      link: 'https://e.com',
      siteLink: 'https://site.e.com',
    });
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(created).toMatchObject({
      title: 'x',
      tags: ['a', 'b'],
      link: 'https://e.com',
      siteLink: 'https://site.e.com',
      sortOrder: 2,
    });
  });

  test('update returns new values for an existing id and bumps updatedAt', async () => {
    const db = await createTestDb();
    const repo = createContentRepository(db);
    const created = await repo.createProject(input('old', 0));
    const [before] = await db.select().from(projects);
    await sleep(5);
    const updated = await repo.updateProject(created.id, input('new', 3));
    expect(updated).toEqual({ ...input('new', 3), id: created.id });
    const [after] = await db.select().from(projects);
    expect(after!.updatedAt.getTime()).toBeGreaterThan(before!.updatedAt.getTime());
  });

  test('update of unknown or malformed id returns null', async () => {
    const repo = await setup();
    expect(await repo.updateProject(crypto.randomUUID(), input('n', 0))).toBeNull();
    expect(await repo.updateProject('not-a-uuid', input('n', 0))).toBeNull();
  });

  test('delete returns true once then false; malformed id is false', async () => {
    const repo = await setup();
    const created = await repo.createProject(input('d', 0));
    expect(await repo.deleteProject(created.id)).toBe(true);
    expect(await repo.deleteProject(created.id)).toBe(false);
    expect(await repo.deleteProject('not-a-uuid')).toBe(false);
  });
});

describe('about', () => {
  test('is null when empty', async () => {
    const repo = await setup();
    expect(await repo.getAbout()).toBeNull();
  });

  test('saveAbout twice keeps one row with the second value', async () => {
    const db = await createTestDb();
    const repo = createContentRepository(db);
    await repo.saveAbout({ bio: ['a'], skills: ['x'] });
    const saved = await repo.saveAbout({ bio: ['b', 'c'], skills: ['y'] });
    expect(saved).toEqual({ bio: ['b', 'c'], skills: ['y'] });
    expect(await repo.getAbout()).toEqual({ bio: ['b', 'c'], skills: ['y'] });
    expect(await db.select().from(about)).toHaveLength(1);
  });
});
