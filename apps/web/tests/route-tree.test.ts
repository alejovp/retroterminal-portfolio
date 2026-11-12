import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createMemoryHistory, createRouter } from '@tanstack/react-router';
import { routeTree } from '../src/routeTree.gen';

const webRoot = join(import.meta.dir, '..');

function makeRouter() {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/'] }) });
}

describe('route tree', () => {
  test('has exactly the five section routes', () => {
    const router = makeRouter();
    const paths = Object.values(router.routesById)
      .filter((route) => route.children === undefined && !route.isRoot)
      .map((route) => route.fullPath)
      .sort();
    expect(paths).toEqual(['/', '/about', '/admin', '/chat', '/projects']);
  });

  test('matches a trailing slash to the same route', () => {
    const router = makeRouter();
    const matches = router.matchRoutes('/projects/');
    expect(matches.at(-1)?.routeId).toBe('/projects');
  });

  test('does not match an unknown path to a section', () => {
    const router = makeRouter();
    const ids = router.matchRoutes('/nope').map((match) => match.routeId);
    expect(ids).not.toContain('/projects');
    expect(ids.filter((id) => id !== '__root__')).toEqual([]);
  });

  test('the root route has a not-found component', () => {
    expect(routeTree.options.notFoundComponent).toBeDefined();
  });

  test('App.tsx and the Section enum are gone', () => {
    expect(existsSync(join(webRoot, 'src', 'App.tsx'))).toBe(false);
    expect(readFileSync(join(webRoot, 'src', 'types.ts'), 'utf8')).not.toContain('Section');
  });
});
