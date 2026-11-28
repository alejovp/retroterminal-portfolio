import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { TabPanel, type TabPanelItem } from './TabPanel';

const panels: TabPanelItem[] = [
  { id: 'chat', title: 'chatbot', tab: 'chat', content: <p>Chat content</p> },
  { id: 'build', title: 'build', tab: 'code·build', content: <p>Build content</p> },
];

describe('TabPanel', () => {
  test('renders a tab for every panel with its index', () => {
    render(<TabPanel panels={panels} />);

    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '[0] chat' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '[1] code·build' })).toBeInTheDocument();
  });

  test('shows only the first panel with tab navigation', () => {
    render(<TabPanel panels={panels} />);

    expect(screen.getByRole('tab', { name: '[0] chat' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: '[0] chat' })).toHaveTextContent('Chat content');
    expect(screen.getByText('Build content').closest('[role="tabpanel"]')).toHaveAttribute('inert');
  });

  test('switches the panel when a tab is clicked', async () => {
    const { user } = render(<TabPanel panels={panels} />);

    await user.click(screen.getByRole('tab', { name: '[1] code·build' }));

    expect(screen.getByRole('tab', { name: '[1] code·build' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel', { name: '[1] code·build' })).toHaveTextContent(
      'Build content',
    );
    expect(screen.getByText('Chat content').closest('[role="tabpanel"]')).toHaveAttribute('inert');
  });

  test('moves between tabs with the arrow keys', async () => {
    const { user } = render(<TabPanel panels={panels} />);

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

  test('keeps every panel on the page with scroll navigation and reports clicks', async () => {
    const onSelect = mock();
    const { user } = render(
      <TabPanel
        panels={panels}
        navigation="scroll"
        activeIndex={0}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('Chat content')).toBeVisible();
    expect(screen.getByText('Build content').closest('[role="tabpanel"]')).not.toHaveAttribute(
      'inert',
    );

    await user.click(screen.getByRole('tab', { name: '[1] code·build' }));

    expect(onSelect).toHaveBeenCalledWith(1);
    expect(screen.getByRole('tab', { name: '[0] chat' })).toHaveAttribute('aria-selected', 'true');
  });

  test('tells its CSS which panel to show with scroll navigation', () => {
    const { container } = render(
      <TabPanel
        panels={panels}
        navigation="scroll"
        activeIndex={1}
      />,
    );

    expect(container.querySelector('.tab-panel-track')).toHaveAttribute('data-active-index', '1');
  });

  test('follows the active index the page gives it', () => {
    render(
      <TabPanel
        panels={panels}
        navigation="scroll"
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
      <TabPanel
        panels={panels}
        statusRight="LIVE"
      />,
    );

    expect(container.querySelector('.tab-panel-status-right')).toHaveTextContent('LIVE');
  });

  test('keeps the viewport, track, panel and tab DOM contract', () => {
    const { container } = render(<TabPanel panels={panels} />);

    expect(
      container.querySelector(
        '.tab-panel-viewport > .tab-panel-track > .tab-panel-item[data-item-index="1"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '.tab-panel-bar > .tab-panel-tabs > .tab-panel-tab[data-tab-index="1"]',
      ),
    ).not.toBeNull();
    expect(container.querySelector('.tab-panel[data-navigation="tabs"]')).not.toBeNull();
  });

  test('shows a single panel without tabs', () => {
    render(<TabPanel panels={[panels[0]]} />);

    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tabpanel')).toBeNull();
    expect(screen.getByText('Chat content')).toBeVisible();
  });

  test('keeps statusRight in the bar for a single panel', () => {
    const { container } = render(
      <TabPanel
        panels={[panels[0]]}
        statusRight="LIVE"
      />,
    );

    expect(container.querySelector('.tab-panel-bar > .tab-panel-status-right')).toHaveTextContent(
      'LIVE',
    );
  });

  test('renders no bar for a single panel without statusRight', () => {
    const { container } = render(<TabPanel panels={[panels[0]]} />);

    expect(container.querySelector('.tab-panel-bar')).toBeNull();
  });

  test('renders no style attribute', () => {
    const { container } = render(<TabPanel panels={panels} />);

    expect(container.querySelector('[style]')).toBeNull();
  });
});
