import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Tag } from './Tag';

describe('Tag', () => {
  test('shows the label', () => {
    render(<Tag>React</Tag>);

    expect(screen.getByText('React')).toBeInTheDocument();
  });
});
