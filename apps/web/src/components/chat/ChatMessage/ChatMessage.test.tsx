import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { render } from '@testing-library/react';
import { ChatMessage } from './ChatMessage';

setupDom();

const timestamp = new Date(2026, 10, 12, 9, 30);

describe('ChatMessage', () => {
  test('labels a user message as USER', () => {
    const { getByText } = render(
      <ChatMessage message={{ role: 'user', text: 'hello', timestamp }} />,
    );

    expect(getByText('hello')).toBeInTheDocument();
    expect(getByText(/USER/)).toBeInTheDocument();
  });

  test('labels a model message as SYS_99', () => {
    const { getByText, queryByText } = render(
      <ChatMessage message={{ role: 'model', text: 'hi there', timestamp }} />,
    );

    expect(getByText('hi there')).toBeInTheDocument();
    expect(getByText(/SYS_99/)).toBeInTheDocument();
    expect(queryByText(/USER/)).not.toBeInTheDocument();
  });
});
