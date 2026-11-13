import { join } from 'node:path';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/bun-sql';
import { migrate } from 'drizzle-orm/bun-sql/migrator';
import * as schema from './schema';

export type Db = PgDatabase<any, typeof schema>;

export const migrationsFolder = join(import.meta.dir, '..', '..', 'drizzle');

export async function connectDb(url: string): Promise<Db> {
  const db = drizzle(url, { schema });

  await migrate(db, { migrationsFolder });

  return db;
}
