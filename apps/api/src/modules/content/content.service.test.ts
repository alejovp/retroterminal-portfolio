import { describe, expect, test } from 'bun:test';
import { createTestDb } from '../../db/test-db';
import { NotFoundError } from '../../shared/http/api-errors';
import { createContentRepository } from './content.repository';
import { createContentService } from './content.service';

const project = {
  title: 'P',
  description: 'd',
  tags: ['a'],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder: 1,
};

async function setupService() {
  const db = await createTestDb();
  return createContentService(createContentRepository(db));
}

describe('content service', () => {
  test('getAbout throws NotFoundError on an empty database', async () => {
    const service = await setupService();
    await expect(service.getAbout()).rejects.toBeInstanceOf(NotFoundError);
  });

  test('updateProject and deleteProject throw NotFoundError for an unknown or malformed id', async () => {
    const service = await setupService();
    for (const id of ['00000000-0000-0000-0000-000000000000', 'not-a-uuid']) {
      await expect(service.updateProject(id, project)).rejects.toBeInstanceOf(NotFoundError);
      await expect(service.deleteProject(id)).rejects.toBeInstanceOf(NotFoundError);
    }
  });
});
