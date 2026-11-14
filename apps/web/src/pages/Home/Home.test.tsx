import { render, screen, stubFetch } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { Home } from './Home';

const statement =
  'I build fast, accessible interfaces with React and TypeScript, and I care about the details you feel but never notice.';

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

    expect(sectionNames).toEqual(['hero', 'statement', 'cta']);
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
      await screen.findByText('A portfolio built as a working retro terminal.'),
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

  test('no longer shows the boot lines', async () => {
    render(<Home />, { route: '/' });

    await screen.findByRole('heading', { level: 1, name: 'HELLO_WORLD' });

    expect(screen.queryByText(/INITIALIZING PORTFOLIO SEQUENCE/)).toBeNull();
  });
});
