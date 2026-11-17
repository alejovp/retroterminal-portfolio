import { createTestQueryClient, render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { queryKeys } from '@/services/queries';
import { splitWords } from './split-words';
import { statement } from './StatementSection';
import { Home } from './Home';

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

  test('splits the statement into words that read as the sentence', async () => {
    const { container } = render(<Home />, { route: '/' });

    await screen.findByRole('heading', { level: 1, name: 'HELLO_WORLD' });

    const words = container.querySelectorAll('.statement-word');

    expect(words.length).toBe(statement.split(' ').length);
    expect(words[0]?.closest('p')?.textContent?.trim()).toBe(statement);
  });

  test('links to projects, chat and source with icons', async () => {
    render(<Home />, { route: '/' });

    const expectedLinks = [
      ['VIEW_PROJECTS', '/projects'],
      ['TALK_TO_AI', '/chat'],
      ['SOURCE', 'https://github.com/alejovp/retroterminal-portfolio'],
    ];

    for (const [name, href] of expectedLinks) {
      const link = await screen.findByRole('link', { name });

      expect(link).toHaveAttribute('href', href);
      expect(link.querySelector('svg')).not.toBeNull();
    }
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

  test('has a word position rule in the stylesheet for every statement word', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'home-scroll.css'), 'utf8');
    const wordRules = stylesheet.match(/\.statement-word:nth-of-type\(\d+\)/g) ?? [];
    const wordCount = splitWords(statement).length;

    expect(wordRules.length).toBe(wordCount);
    expect(stylesheet).toContain(`--word-count: ${wordCount};`);
  });

  test.each(['home-scroll.css', 'stats-section.css'])(
    'turns every scroll animation in %s off when the FX switch is off',
    (stylesheetName) => {
      const stylesheet = readFileSync(join(import.meta.dir, stylesheetName), 'utf8');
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

  test('shows the stats tabs only while the cards slide', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'stats-section.css'), 'utf8');
    const motionStart = stylesheet.indexOf('@media (prefers-reduced-motion: no-preference)');
    const hiddenRule = /^\.stats-session \.terminal-window-tabs \{\s*display: none;/m;
    const shownRule =
      /:root:not\(\[data-scroll-effects="off"\]\) \.stats-session \.terminal-window-tabs \{\s*display: flex;/;

    expect(stylesheet.slice(0, motionStart)).toMatch(hiddenRule);
    expect(stylesheet.slice(motionStart)).toMatch(shownRule);
  });

  test('uses the same outlined look for every call to action button', async () => {
    render(<Home />, { route: '/' });

    for (const name of ['VIEW_PROJECTS', 'TALK_TO_AI', 'SOURCE']) {
      expect(await screen.findByRole('link', { name })).toHaveClass('bg-transparent');
    }
  });
});
