import { Hono } from 'hono';
import { createRequestLogger, type LogEntry } from '../../shared/logging/request-log';
import type { ContentService } from './content.service';

export type ContentRoutesOptions = {
  log?: (entry: LogEntry) => void;
  now?: () => number;
};

export function createContentRoutes(
  contentService: ContentService,
  { log, now = Date.now }: ContentRoutesOptions = {},
) {
  return new Hono()
    .use('/projects', createRequestLogger(log, now))
    .use('/about', createRequestLogger(log, now))
    .get('/projects', async (c) => c.json(await contentService.listProjects()))
    .get('/about', async (c) => c.json(await contentService.getAbout()));
}
