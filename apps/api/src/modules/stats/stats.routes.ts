import { Hono } from 'hono';
import { createRequestLogger, type RequestLog } from '../../shared/logging/request-log';
import type { StatsService } from './stats.service';

export type StatsRoutesOptions = {
  log?: RequestLog;
  now?: () => number;
};

export function createStatsRoutes(
  statsService: StatsService,
  { log, now = Date.now }: StatsRoutesOptions = {},
) {
  return new Hono().use('/stats', createRequestLogger(log, now)).get('/stats', async (c) => {
    const stats = await statsService.getStats();

    c.header('Cache-Control', 'public, max-age=60');

    return c.json(stats);
  });
}
