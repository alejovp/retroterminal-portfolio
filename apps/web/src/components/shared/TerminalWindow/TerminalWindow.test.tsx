import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { TerminalWindow, type TerminalWindowCard } from './TerminalWindow';

const cards: TerminalWindowCard[] = [
  { id: 'chat', title: 'chatbot', tab: 'chat', content: <p>Chat content</p> },
  { id: 'build', title: 'build', tab: 'code·build', content: <p>Build content</p> },
];

describe('TerminalWindow', () => {
  test('renders every card title and content', () => {
    render(<TerminalWindow cards={cards} />);

    expect(screen.getByText('chatbot')).toBeInTheDocument();
    expect(screen.getByText('build')).toBeInTheDocument();
    expect(screen.getByText('Chat content')).toBeInTheDocument();
    expect(screen.getByText('Build content')).toBeInTheDocument();
  });

  test('renders the tabs with their index', () => {
    render(<TerminalWindow cards={cards} />);

    expect(screen.getByText('[0] chat')).toBeInTheDocument();
    expect(screen.getByText('[1] code·build')).toBeInTheDocument();
  });

  test('marks only the first tab active by default', () => {
    render(<TerminalWindow cards={cards} />);

    expect(screen.getByText('[0] chat')).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('[1] code·build')).not.toHaveAttribute('data-active');
  });

  test('marks the tab at activeIndex', () => {
    render(
      <TerminalWindow
        cards={cards}
        activeIndex={1}
      />,
    );

    expect(screen.getByText('[1] code·build')).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('[0] chat')).not.toHaveAttribute('data-active');
  });

  test('renders the status on the right', () => {
    render(
      <TerminalWindow
        cards={cards}
        statusRight="ONLINE"
      />,
    );

    expect(screen.getByText('ONLINE')).toHaveClass('terminal-window-status-right');
  });

  test('keeps the viewport, track, card and tab DOM contract', () => {
    const { container } = render(<TerminalWindow cards={cards} />);

    expect(
      container.querySelector(
        '.terminal-window-viewport > .terminal-window-track > .terminal-window-card[data-card-index="1"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '.terminal-window-statusbar > .terminal-window-tabs > .terminal-window-tab[data-tab-index="1"]',
      ),
    ).not.toBeNull();
  });

  test('renders no style attribute', () => {
    const { container } = render(<TerminalWindow cards={cards} />);

    expect(container.querySelector('[style]')).toBeNull();
  });
});
