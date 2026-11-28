import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  tags: text('tags')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  link: text('link'),
  siteLink: text('site_link'),
  year: text('year').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const about = pgTable(
  'about',
  {
    id: integer('id').primaryKey(),
    bio: text('bio').array().notNull(),
    skills: text('skills').array().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('about_singleton', sql`${table.id} = 1`)],
);

export const sessions = pgTable('sessions', {
  idHash: text('id_hash').primaryKey(),
  credentialFp: text('credential_fp').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const chatEvents = pgTable(
  'chat_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    thinkingMs: integer('thinking_ms'),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    reasoningTokens: integer('reasoning_tokens'),
    finishReason: text('finish_reason').notNull(),
  },
  (table) => [index('chat_events_created_at_idx').on(table.createdAt)],
);
