import { describe, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { createTestDb } from '../../db/test-db';
import { chatEvents } from '../../db/schema';
import { createChatEventsRepository } from './chat-events.repository';

const now = new Date('2026-11-16T12:00:00Z');
const repliedAt = new Date('2026-11-16T10:00:00Z');

async function setup() {
  const db = await createTestDb();

  return { db, repository: createChatEventsRepository(db) };
}

describe('chat events repository', () => {
  test('summarizes an empty table as zeros', async () => {
    const { repository } = await setup();

    const stats = await repository.summarize(now);

    expect(stats.questionsAnswered).toBe(0);
    expect(stats.averageThinkingMs).toBeNull();
    expect(stats.tokensServed).toBe(0);
    expect(stats.lastQuestionAt).toBeNull();
    expect(stats.days).toHaveLength(14);
    expect(stats.days.every((day) => day.questions === 0)).toBe(true);
    expect(stats.days[13]?.day).toBe('2026-11-16');
    expect(stats.days[0]?.day).toBe('2026-11-03');
  });

  test('records a reply and counts it', async () => {
    const { db, repository } = await setup();

    await repository.record({
      finishReason: 'stop',
      model: 'm',
      thinkingMs: 1200,
      usage: { inputTokens: 9000, outputTokens: 300 },
    });

    await db.update(chatEvents).set({ createdAt: repliedAt });

    const stats = await repository.summarize(now);

    expect(stats.questionsAnswered).toBe(1);
    expect(stats.averageThinkingMs).toBe(1200);
    expect(stats.tokensServed).toBe(300);
    expect(stats.lastQuestionAt).toBe(repliedAt.toISOString());
    expect(stats.days[13]?.questions).toBe(1);
    expect(stats.days[13]?.outputTokens).toBe(300);
    expect(stats.days[13]?.averageThinkingMs).toBe(1200);
  });

  test('counts replies without thinking or usage but skips them in the average', async () => {
    const { db, repository } = await setup();

    await repository.record({
      finishReason: 'stop',
      model: 'm',
      thinkingMs: 1000,
      usage: { inputTokens: 10, outputTokens: 50 },
    });
    await repository.record({ finishReason: 'other', model: 'm' });

    await db.update(chatEvents).set({ createdAt: repliedAt });

    const stats = await repository.summarize(now);

    expect(stats.questionsAnswered).toBe(2);
    expect(stats.averageThinkingMs).toBe(1000);
    expect(stats.tokensServed).toBe(50);
  });

  test('reports a null average when no row has thinking', async () => {
    const { db, repository } = await setup();

    await repository.record({ finishReason: 'stop', model: 'm' });

    await db.update(chatEvents).set({ createdAt: repliedAt });

    const stats = await repository.summarize(now);

    expect(stats.questionsAnswered).toBe(1);
    expect(stats.averageThinkingMs).toBeNull();
    expect(stats.days[13]?.averageThinkingMs).toBeNull();
  });

  test('splits days at UTC midnight', async () => {
    const { db, repository } = await setup();

    await db.execute(sql`SET TIME ZONE 'America/New_York'`);
    await db.insert(chatEvents).values([
      { createdAt: new Date('2026-11-15T23:59:59Z'), finishReason: 'stop' },
      { createdAt: new Date('2026-11-16T00:00:01Z'), finishReason: 'stop' },
    ]);

    const stats = await repository.summarize(now);
    const previousDay = stats.days.find((day) => day.day === '2026-11-15');
    const today = stats.days.find((day) => day.day === '2026-11-16');

    expect(previousDay?.questions).toBe(1);
    expect(today?.questions).toBe(1);
  });

  test('ignores rows older than 14 days in days but counts them in totals', async () => {
    const { db, repository } = await setup();

    await db.insert(chatEvents).values([
      { createdAt: new Date('2026-11-02T23:59:59Z'), finishReason: 'stop', outputTokens: 70 },
      { createdAt: new Date('2026-11-03T00:00:00Z'), finishReason: 'stop', outputTokens: 5 },
    ]);

    const stats = await repository.summarize(now);

    expect(stats.questionsAnswered).toBe(2);
    expect(stats.tokensServed).toBe(75);
    expect(stats.days[0]?.day).toBe('2026-11-03');
    expect(stats.days[0]?.questions).toBe(1);
    expect(stats.days.reduce((total, day) => total + day.questions, 0)).toBe(1);
  });
});
