import { Hono } from 'hono';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import type { ContentRepository } from '../content/repository';

const notFound: ApiErrorBody = { error: 'NOT_FOUND' };

export function createContentRoutes(content: ContentRepository) {
  return new Hono()
    .get('/projects', async (c) => c.json(await content.listProjects()))
    .get('/about', async (c) => {
      const about = await content.getAbout();
      if (!about) return c.json(notFound, 404);
      return c.json(about);
    });
}
