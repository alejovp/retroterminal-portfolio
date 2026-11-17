import { createTestQueryClient, render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, mock, test } from 'bun:test';
import type { StatsResponse } from '@portfolio/shared/stats';
import * as buildInfoModule from '@/services/build-info';
import { queryKeys } from '@/services/queries';
import { StatsSection } from './StatsSection';

mock.module('@/services/build-info', () => ({
  ...buildInfoModule,
  buildInfo: { commit: 'a9220a3', builtOn: '2026-11-16', testCount: 214 },
}));

function makeStats(overrides: Partial<StatsResponse> = {}): StatsResponse {
  return {
    chat: {
      questionsAnswered: 1284,
      averageThinkingMs: 41_200,
      tokensServed: 2_100_000,
      lastQuestionAt: new Date(Date.now() - 6 * 60_000).toISOString(),
      days: Array.from({ length: 14 }, (_unused, position) => ({
        day: `2026-11-${String(position + 1).padStart(2, '0')}`,
        questions: position + 1,
        averageThinkingMs: 40_000,
        outputTokens: (position + 1) * 1000,
      })),
    },
    code: {
      commits: 312,
      lastCommitAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      ciStatus: 'passing',
    },
    ...overrides,
  };
}

function renderWithStats(stats: StatsResponse) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.stats, stats);

  return render(<StatsSection />, { queryClient });
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('StatsSection', () => {
  test('renders the heading and the live values', () => {
    renderWithStats(makeStats());

    expect(
      screen.getByRole('heading', { level: 2, name: 'SYSTEM_STATISTICS' }),
    ).toBeInTheDocument();

    for (const value of ['1,284', '41.2s', '2.1M', '6 min ago', '312', '2 h ago', 'a9220a3']) {
      expect(screen.getAllByText(value).length).toBeGreaterThan(0);
    }

    const tokensCount = screen.getAllByText('2.1M').find((element) => element.dataset.countTo);

    expect(tokensCount).toHaveAttribute('data-count-to', '21');
    expect(tokensCount).toHaveAttribute('data-count-unit', 'tenths');
    expect(tokensCount).toHaveAttribute('data-suffix', 'M');

    const thinkingCount = screen.getAllByText('41.2s').find((element) => element.dataset.countTo);

    expect(thinkingCount).toHaveAttribute('data-count-to', '412');
    expect(thinkingCount).toHaveAttribute('data-count-unit', 'tenths');
    expect(thinkingCount).toHaveAttribute('data-suffix', 's');

    expect(screen.getByText('● PASSING')).toBeInTheDocument();
    expect(screen.getAllByText('214 ✓').length).toBeGreaterThan(0);
    expect(screen.getByText('2026-11-16')).toBeInTheDocument();
    expect(screen.getByText('questions / day · last 14 days')).toBeInTheDocument();
  });

  test('shows real zeros, dashes and a caption for an empty chat', () => {
    const stats = makeStats();
    renderWithStats({
      ...stats,
      chat: {
        questionsAnswered: 0,
        averageThinkingMs: null,
        tokensServed: 0,
        lastQuestionAt: null,
        days: stats.chat.days.map((day) => ({
          ...day,
          questions: 0,
          averageThinkingMs: null,
          outputTokens: 0,
        })),
      },
    });

    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBe(2);
    expect(screen.getByText('no questions yet')).toBeInTheDocument();
  });

  test('shows unknown CI and dashes when GitHub is unreachable', () => {
    renderWithStats(makeStats({ code: null }));

    expect(screen.getByText('● UNKNOWN')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBe(2);
    expect(screen.getAllByText('214').length).toBeGreaterThan(0);
    expect(screen.queryByText('214 ✓')).toBeNull();
  });

  test('shows a failing CI run and a cross on the tests', () => {
    const stats = makeStats();

    renderWithStats({
      ...stats,
      code: { commits: 312, lastCommitAt: null, ciStatus: 'failing' },
    });

    expect(screen.getByText('● FAILING')).toBeInTheDocument();
    expect(screen.getAllByText('214 ✗').length).toBeGreaterThan(0);
  });

  test('shows the archive status in the data blocks but still the build commit', async () => {
    render(<StatsSection />);

    const messages = await screen.findAllByText(/WAKING UP ARCHIVE SERVICE/, undefined, {
      timeout: 3000,
    });

    expect(messages.length).toBe(3);
    expect(screen.getByText('a9220a3')).toBeInTheDocument();
  });

  test('compares avg thinking only with the days that have a thinking time', () => {
    const stats = makeStats();
    stats.chat.days = stats.chat.days.map((day, position) => {
      if (position >= 12) {
        return { ...day, averageThinkingMs: 40_000 };
      }

      return { ...day, questions: 0, averageThinkingMs: null, outputTokens: 0 };
    });

    const { container } = renderWithStats(stats);
    const thinkingRow = screen.getByText('avg thinking').closest('[class*="stats-row"]');
    const levelBar = (thinkingRow ?? container).querySelector('[data-level]');

    expect(levelBar?.getAttribute('data-level')).toBe('5');
  });

  test('shows level 0 on the avg thinking bar when today has no thinking time', () => {
    const stats = makeStats();
    stats.chat.days = stats.chat.days.map((day, position) => {
      if (position === 13) {
        return { ...day, averageThinkingMs: null };
      }

      return day;
    });

    const { container } = renderWithStats(stats);
    const thinkingRow = screen.getByText('avg thinking').closest('[class*="stats-row"]');
    const levelBar = (thinkingRow ?? container).querySelector('[data-level]');

    expect(levelBar?.getAttribute('data-level')).toBe('0');
  });

  test('renders no style attribute', () => {
    const { container } = renderWithStats(makeStats());

    expect(container.querySelectorAll('[style]').length).toBe(0);
  });
});
