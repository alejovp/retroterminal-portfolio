import { Hono } from 'hono';
import type { ApiErrorBody } from '@portfolio/shared/limits';
import type { ContentRepository } from '../content/repository';
import { createRequestLogger, type LogEntry } from '../shared/logging/request-log';

const notFound: ApiErrorBody = { error: 'NOT_FOUND' };

export function createContentRoutes(
  content: ContentRepository,
  opts: { log?: (entry: LogEntry) => void; now?: () => number } = {},
) {
  return new Hono()
    .use('/projects', createRequestLogger(opts.log, opts.now ?? Date.now))
    .use('/about', createRequestLogger(opts.log, opts.now ?? Date.now))
    .get('/projects', async (c) => c.json(await content.listProjects()))
    .get('/about', async (c) => {
      const about = await content.getAbout();
      if (!about) {
        return c.json(notFound, 404);
      }
      return c.json(about);
    });
}
