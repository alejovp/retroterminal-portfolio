import { describe, expect, test } from 'bun:test';
import { setupApp } from '../../test/setup-app';

const project = (title: string, sortOrder: number) => ({
  title,
  description: 'd',
  tags: ['a'],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder,
});

describe('public content routes', () => {
  test('GET /api/projects returns projects in order', async () => {
    const { content, request } = await setupApp();
    await content.createProject(project('Second', 2));
    await content.createProject(project('First', 1));
    const res = await request('/api/projects');
    expect(res.status).toBe(200);
    const list = (await res.json()) as { title: string }[];
    expect(list.map((p) => p.title)).toEqual(['First', 'Second']);
  });

  test('GET /api/about is 404 NOT_FOUND on an empty database and 200 after saving', async () => {
    const { content, request } = await setupApp();
    const missing = await request('/api/about');
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ error: 'NOT_FOUND' });
    await content.saveAbout({ bio: ['hi'], skills: ['ts'] });
    const res = await request('/api/about');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ bio: ['hi'], skills: ['ts'] });
  });
});
