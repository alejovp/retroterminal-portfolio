import { Hono } from 'hono';
import type { ContentRepository } from '../content/repository';
import { NotFoundError } from '../shared/http/api-errors';
import { createRequestLogger, type LogEntry } from '../shared/logging/request-log';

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
        throw new NotFoundError();
      }
      return c.json(about);
    });
}
