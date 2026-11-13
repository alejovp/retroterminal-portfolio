import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Panel } from './Panel';

describe('Panel', () => {
  test('shows the title as a heading and the content', () => {
    render(<Panel title="> ABOUT_ME">Bio text</Panel>);

    expect(screen.getByRole('heading', { name: '> ABOUT_ME' })).toBeInTheDocument();
    expect(screen.getByText('Bio text')).toBeInTheDocument();
  });

  test('renders without a heading when there is no title', () => {
    render(
      <Panel
        color="danger"
        border="double"
      >
        Content
      </Panel>,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Content').className).toContain('border-red-500');
    expect(screen.getByText('Content').className).toContain('border-double');
  });
});
