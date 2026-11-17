import { count, gte, max, sql } from 'drizzle-orm';
import type { ChatReplyDetails } from '@portfolio/shared/chat-stream';
import { STATS_ACTIVITY_DAYS, type ChatStats, type StatsDay } from '@portfolio/shared/stats';
import type { Db } from '../../db/client';
import { chatEvents } from '../../db/schema';

export type ChatEventsRepository = {
  record(details: ChatReplyDetails): Promise<void>;
  summarize(now: Date): Promise<ChatStats>;
};

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const toNumberOrNull = (value: string | null): number | null => {
  if (value === null) {
    return null;
  }

  return Number(value);
};

const utcMidnight = (moment: Date): number =>
  Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth(), moment.getUTCDate());

export function createChatEventsRepository(db: Db): ChatEventsRepository {
  return {
    async record(details) {
      await db.insert(chatEvents).values({
        finishReason: details.finishReason,
        thinkingMs: details.thinkingMs ?? null,
        inputTokens: details.usage?.inputTokens ?? null,
        outputTokens: details.usage?.outputTokens ?? null,
        reasoningTokens: details.usage?.reasoningTokens ?? null,
      });
    },

    async summarize(now) {
      const lastDayStart = utcMidnight(now);
      const firstDayStart = lastDayStart - (STATS_ACTIVITY_DAYS - 1) * MILLISECONDS_PER_DAY;
      const utcDay = sql<string>`to_char(${chatEvents.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;

      const [totals] = await db
        .select({
          questions: count(),
          averageThinkingMs: sql<string | null>`avg(${chatEvents.thinkingMs})`,
          tokensServed: sql<string>`coalesce(sum(${chatEvents.outputTokens}), 0)`,
          lastQuestionAt: max(chatEvents.createdAt),
        })
        .from(chatEvents);

      const dayRows = await db
        .select({
          day: utcDay,
          questions: count(),
          averageThinkingMs: sql<string | null>`avg(${chatEvents.thinkingMs})`,
          outputTokens: sql<string>`coalesce(sum(${chatEvents.outputTokens}), 0)`,
        })
        .from(chatEvents)
        .where(gte(chatEvents.createdAt, new Date(firstDayStart)))
        .groupBy(utcDay);

      const rowsByDay = new Map(dayRows.map((row) => [row.day, row]));
      const days: StatsDay[] = [];

      for (let offset = 0; offset < STATS_ACTIVITY_DAYS; offset += 1) {
        const day = new Date(firstDayStart + offset * MILLISECONDS_PER_DAY)
          .toISOString()
          .slice(0, 10);
        const row = rowsByDay.get(day);

        days.push({
          day,
          questions: row?.questions ?? 0,
          averageThinkingMs: toNumberOrNull(row?.averageThinkingMs ?? null),
          outputTokens: Number(row?.outputTokens ?? 0),
        });
      }

      return {
        questionsAnswered: totals?.questions ?? 0,
        averageThinkingMs: toNumberOrNull(totals?.averageThinkingMs ?? null),
        tokensServed: Number(totals?.tokensServed ?? 0),
        lastQuestionAt: totals?.lastQuestionAt ? totals.lastQuestionAt.toISOString() : null,
        days,
      };
    },
  };
}
