import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { TerminalWindow, type TerminalWindowPanel } from './TerminalWindow';

const panels: TerminalWindowPanel[] = [
  { id: 'chat', title: 'chatbot', tab: 'chat', content: <p>Chat content</p> },
  { id: 'build', title: 'build', tab: 'code·build', content: <p>Build content</p> },
];

describe('TerminalWindow', () => {
  test('renders a tab for every panel with its index', () => {
    render(<TerminalWindow panels={panels} />);

    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '[0] chat' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '[1] code·build' })).toBeInTheDocument();
  });

  test('shows only the first panel in click mode', () => {
    render(<TerminalWindow panels={panels} />);

    expect(screen.getByRole('tab', { name: '[0] chat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: '[0] chat' })).toHaveTextContent('Chat content');
    expect(screen.getByText('Build content').closest('[role="tabpanel"]')).toHaveAttribute(
      'hidden',
    );
  });

  test('switches the panel when a tab is clicked', async () => {
    const { user } = render(<TerminalWindow panels={panels} />);

    await user.click(screen.getByRole('tab', { name: '[1] code·build' }));

    expect(screen.getByRole('tab', { name: '[1] code·build' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel', { name: '[1] code·build' })).toHaveTextContent(
      'Build content',
    );
    expect(screen.getByText('Chat content').closest('[role="tabpanel"]')).toHaveAttribute('hidden');
  });

  test('moves between tabs with the arrow keys', async () => {
    const { user } = render(<TerminalWindow panels={panels} />);

    await user.click(screen.getByRole('tab', { name: '[0] chat' }));
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: '[1] code·build' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: '[1] code·build' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: '[0] chat' })).toHaveFocus();
  });

  test('keeps every panel on the page in scroll mode and reports clicks', async () => {
    const onSelect = mock();
    const { user } = render(
      <TerminalWindow
        panels={panels}
        mode="scroll"
        activeIndex={0}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('Chat content')).toBeVisible();
    expect(screen.getByText('Build content').closest('[role="tabpanel"]')).not.toHaveAttribute(
      'hidden',
    );

    await user.click(screen.getByRole('tab', { name: '[1] code·build' }));

    expect(onSelect).toHaveBeenCalledWith(1);
    expect(screen.getByRole('tab', { name: '[0] chat' })).toHaveAttribute('aria-selected', 'true');
  });

  test('follows the active index the page gives it', () => {
    render(
      <TerminalWindow
        panels={panels}
        mode="scroll"
        activeIndex={1}
      />,
    );

    expect(screen.getByRole('tab', { name: '[1] code·build' })).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(screen.getByRole('tab', { name: '[0] chat' })).not.toHaveAttribute('data-active');
  });

  test('renders statusRight in its own slot', () => {
    const { container } = render(
      <TerminalWindow
        panels={panels}
        statusRight="LIVE"
      />,
    );

    expect(container.querySelector('.terminal-window-status-right')).toHaveTextContent('LIVE');
  });

  test('keeps the viewport, track, panel and tab DOM contract', () => {
    const { container } = render(<TerminalWindow panels={panels} />);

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
    expect(container.querySelector('.terminal-window[data-mode="click"]')).not.toBeNull();
  });

  test('renders no style attribute', () => {
    const { container } = render(<TerminalWindow panels={panels} />);

    expect(container.querySelector('[style]')).toBeNull();
  });
});
