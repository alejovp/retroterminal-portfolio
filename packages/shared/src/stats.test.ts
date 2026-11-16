import { test, expect } from 'bun:test';
import { STATS_ACTIVITY_DAYS, statsResponseSchema } from './stats';

const buildDay = (index: number) => ({
  day: `2026-11-${String(index + 1).padStart(2, '0')}`,
  questions: index,
  averageThinkingMs: index === 0 ? null : 1200.5,
  outputTokens: index * 10,
});

const buildResponse = () => ({
  chat: {
    questionsAnswered: 42,
    averageThinkingMs: 1500,
    tokensServed: 12345,
    lastQuestionAt: '2026-11-14T10:20:30.000Z',
    days: Array.from({ length: STATS_ACTIVITY_DAYS }, (_, index) => buildDay(index)),
  },
  code: {
    commits: 120,
    lastCommitAt: '2026-11-13T08:00:00Z',
    ciStatus: 'passing',
  },
});

test('accepts a full response', () => {
  expect(statsResponseSchema.safeParse(buildResponse()).success).toBe(true);
});

test('accepts code: null', () => {
  expect(statsResponseSchema.safeParse({ ...buildResponse(), code: null }).success).toBe(true);
});

test('rejects days that are not 14 long', () => {
  const response = buildResponse();
  response.chat.days = response.chat.days.slice(0, 13);

  expect(statsResponseSchema.safeParse(response).success).toBe(false);
});

test('rejects a negative question count', () => {
  const response = buildResponse();
  response.chat.questionsAnswered = -1;

  expect(statsResponseSchema.safeParse(response).success).toBe(false);
});

test('rejects an unknown ci status', () => {
  const response = buildResponse();
  response.code.ciStatus = 'exploding';

  expect(statsResponseSchema.safeParse(response).success).toBe(false);
});
