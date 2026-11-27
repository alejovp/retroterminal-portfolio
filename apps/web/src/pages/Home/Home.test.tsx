import { createTestQueryClient, render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { queryKeys } from '@/services/queries';
import { Home } from './Home';

const sectionStylesheets = readdirSync(join(import.meta.dir, 'sections'), { recursive: true })
  .map(String)
  .filter((path) => path.endsWith('.css'))
  .map((path) => join('sections', path));

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('Home', () => {
  test('renders the sections in order', async () => {
    const { container } = render(<Home />, { route: '/' });

    await screen.findByRole('heading', { level: 1, name: 'HELLO_WORLD' });

    const sectionNames = Array.from(container.querySelectorAll('[data-section]')).map((section) =>
      section.getAttribute('data-section'),
    );

    expect(sectionNames).toEqual(['hero', 'statement', 'reveal', 'stats', 'cta']);
  });

  test('uses HELLO_WORLD as the page heading', async () => {
    render(<Home />, { route: '/' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'HELLO_WORLD' }),
    ).toBeInTheDocument();
  });

  test('shows the tagline', async () => {
    render(<Home />, { route: '/' });

    expect(
      await screen.findByText('My portfolio, built as a working retro computer.'),
    ).toBeInTheDocument();
  });

  test('links to chat and source with icons', async () => {
    render(<Home />, { route: '/' });

    const expectedLinks = [
      ['TALK_TO_AI', '/chat'],
      ['SOURCE', 'https://github.com/alejovp/retroterminal-portfolio'],
    ];

    for (const [name, href] of expectedLinks) {
      const link = await screen.findByRole('link', { name });

      expect(link).toHaveAttribute('href', href);
      expect(link.querySelector('svg')).not.toBeNull();
    }

    expect(screen.queryByRole('link', { name: 'VIEW_PROJECTS' })).toBeNull();
  });

  test('uses no inline styles', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.about, { bio: [], skills: ['React', 'TypeScript'] });
    queryClient.setQueryData(queryKeys.stats, {
      chat: {
        questionsAnswered: 12,
        averageThinkingMs: 4000,
        tokensServed: 900,
        lastQuestionAt: new Date().toISOString(),
        days: Array.from({ length: 14 }, (_unused, position) => ({
          day: `2026-11-${String(position + 1).padStart(2, '0')}`,
          questions: position,
          averageThinkingMs: 4000,
          outputTokens: position * 10,
        })),
      },
      code: { commits: 40, lastCommitAt: new Date().toISOString(), ciStatus: 'passing' },
    });

    const { container } = render(<Home />, { route: '/', queryClient });

    await screen.findByRole('heading', { level: 2, name: 'SYSTEM_STATISTICS' });

    expect(container.querySelectorAll('[style]').length).toBe(0);
  });

  test.each(sectionStylesheets)(
    'turns every scroll animation in %s off when the FX switch is off',
    (stylesheetPath) => {
      const stylesheet = readFileSync(join(import.meta.dir, stylesheetPath), 'utf8');
      const motionBlock = stylesheet.slice(
        stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)'),
        stylesheet.indexOf('@keyframes'),
      );
      const selectors = motionBlock.match(/^ {4}[^ @}][^{]*\{/gm) ?? [];

      expect(selectors.length).toBeGreaterThan(0);

      for (const selector of selectors) {
        expect(selector.trim()).toStartWith(':root:not([data-scroll-effects="off"]) ');
      }
    },
  );

  test('stops the screen flicker on Home while scroll effects run', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'home.css'), 'utf8');
    const flickerRule =
      /@supports \(animation-timeline: view\(\)\) \{\s*:root:not\(\[data-scroll-effects="off"\]\) \.crt-flicker:has\(\.home-scroll\) \{\s*animation: none;/;

    expect(stylesheet).toMatch(flickerRule);
  });

  test('uses the same outlined look for every call to action button', async () => {
    render(<Home />, { route: '/' });

    for (const name of ['TALK_TO_AI', 'SOURCE']) {
      expect(await screen.findByRole('link', { name })).toHaveClass('bg-transparent');
    }
  });
});
