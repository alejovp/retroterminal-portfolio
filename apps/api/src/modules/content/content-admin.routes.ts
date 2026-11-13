import { Hono } from 'hono';
import { aboutSchema, projectInputSchema } from '@portfolio/shared';
import type { AuthService } from '../auth/auth.service';
import { requireSession } from '../auth/require-session';
import { jsonBody } from '../../shared/http/json-body';
import type { ContentService } from './content.service';

export type ContentAdminRoutesDeps = {
  contentService: ContentService;
  authService: AuthService;
  siteOrigin: string;
};

export function createContentAdminRoutes({
  contentService,
  authService,
  siteOrigin,
}: ContentAdminRoutesDeps) {
  const session = requireSession(authService, siteOrigin);

  return new Hono()
    .post('/projects', session, jsonBody(projectInputSchema), async (c) =>
      c.json(await contentService.createProject(c.req.valid('json')), 201),
    )
    .put('/projects/:id', session, jsonBody(projectInputSchema), async (c) =>
      c.json(await contentService.updateProject(c.req.param('id'), c.req.valid('json')), 200),
    )
    .delete('/projects/:id', session, async (c) => {
      await contentService.deleteProject(c.req.param('id'));

      return c.body(null, 204);
    })
    .put('/about', session, jsonBody(aboutSchema), async (c) =>
      c.json(await contentService.saveAbout(c.req.valid('json')), 200),
    );
}
