import { Hono } from 'hono';
import { aboutSchema, projectInputSchema } from '@portfolio/shared';
import type { AuthService } from '../modules/auth/auth.service';
import { requireSession } from '../modules/auth/require-session';
import { NotFoundError } from '../shared/http/api-errors';
import { jsonBody } from '../shared/http/json-body';
import type { ContentRepository } from '../content/repository';

export type AdminDeps = {
  content: ContentRepository;
  authService: AuthService;
  siteOrigin: string;
};

export function createAdminRoutes(deps: AdminDeps) {
  const { content } = deps;
  const session = requireSession(deps.authService, deps.siteOrigin);

  return new Hono()
    .post('/projects', session, jsonBody(projectInputSchema), async (c) =>
      c.json(await content.createProject(c.req.valid('json')), 201),
    )
    .put('/projects/:id', session, jsonBody(projectInputSchema), async (c) => {
      const project = await content.updateProject(c.req.param('id'), c.req.valid('json'));
      if (!project) {
        throw new NotFoundError();
      }
      return c.json(project, 200);
    })
    .delete('/projects/:id', session, async (c) => {
      if (!(await content.deleteProject(c.req.param('id')))) {
        throw new NotFoundError();
      }
      return c.body(null, 204);
    })
    .put('/about', session, jsonBody(aboutSchema), async (c) =>
      c.json(await content.saveAbout(c.req.valid('json')), 200),
    );
}
