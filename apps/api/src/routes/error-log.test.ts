import { describe, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { classifyError } from '../errors';
import { createTestDb } from '../db/test-db';
import { setupApp } from '../test/setup-app';

async function realDbError(): Promise<unknown> {
  const db = await createTestDb();
  try {
    await db.execute(sql`select * from no_such_table`);
  } catch (error) {
    return error;
  }
  throw new Error('expected a database error');
}

describe('error classification', () => {
  test('a Drizzle query error is classified as db', async () => {
    const error = await realDbError();
    expect(error).toBeInstanceOf(DrizzleQueryError);
    expect(classifyError(error)).toBe('db');
  });

  test('any other error is classified as internal', () => {
    expect(classifyError(new Error('boom'))).toBe('internal');
    expect(classifyError('not an error')).toBe('internal');
  });
});

describe('request logs', () => {
  test('a successful public request is logged without an error tag', async () => {
    const { request, logs } = await setupApp();
    const res = await request('/api/projects');
    expect(res.status).toBe(200);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ route: '/api/projects', status: 200 });
    expect(typeof logs[0]!.latencyMs).toBe('number');
    expect('error' in logs[0]!).toBe(false);
  });

  test('a database failure on a public route is logged as db without details', async () => {
    const dbError = await realDbError();
    const { request, logs } = await setupApp({
      wrapContent: (content) => ({
        ...content,
        getAbout: async () => {
          throw dbError;
        },
      }),
    });
    const res = await request('/api/about');
    expect(res.status).toBe(500);
    expect(await res.text()).toBe('Internal Server Error');
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ route: '/api/about', status: 500, error: 'db' });
    expect(JSON.stringify(logs)).not.toContain('no_such_table');
  });

  test('any other failure on a public route is logged as internal', async () => {
    const { request, logs } = await setupApp({
      wrapContent: (content) => ({
        ...content,
        listProjects: async () => {
          throw new Error('SECRET_DETAIL');
        },
      }),
    });
    const res = await request('/api/projects');
    expect(res.status).toBe(500);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ route: '/api/projects', status: 500, error: 'internal' });
    expect(JSON.stringify(logs)).not.toContain('SECRET_DETAIL');
  });

  test('a database failure on an admin route is logged once as db', async () => {
    const dbError = await realDbError();
    const { request, logs, sessions } = await setupApp();
    sessions.isValid = async () => {
      throw dbError;
    };
    const res = await request('/api/admin/session', { headers: { Cookie: 'session=x' } });
    expect(res.status).toBe(500);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ route: '/api/admin/session', status: 500, error: 'db' });
  });
});
