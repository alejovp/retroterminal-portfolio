import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { ChatMessage } from './ChatMessage';

const timestamp = new Date(2026, 10, 12, 9, 30);

describe('ChatMessage', () => {
  test('labels a user message as USER', () => {
    render(<ChatMessage message={{ role: 'user', text: 'hello', timestamp }} />);

    expect(screen.getByText('hello')).toBeInTheDocument();
    expect(screen.getByText(/USER/)).toBeInTheDocument();
  });

  test('labels a model message as SYS_99', () => {
    render(<ChatMessage message={{ role: 'model', text: 'hi there', timestamp }} />);

    expect(screen.getByText('hi there')).toBeInTheDocument();
    expect(screen.getByText(/SYS_99/)).toBeInTheDocument();
    expect(screen.queryByText(/USER/)).not.toBeInTheDocument();
  });
});
