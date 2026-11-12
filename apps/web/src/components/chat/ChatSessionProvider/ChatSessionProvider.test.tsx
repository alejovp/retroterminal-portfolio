import { setupDom } from '../../../../tests/dom';
import { describe, expect, spyOn, test } from 'bun:test';
import { render } from '@testing-library/react';
import { setupUser } from '../../../../tests/render';
import { appendUser } from '@/services/chat-session';
import { ChatSessionProvider, useChatMessages } from './ChatSessionProvider';

setupDom();

function MessageCount() {
  const [messages] = useChatMessages();
  return <div>COUNT: {messages.length}</div>;
}

function AddMessage() {
  const [, setMessages] = useChatMessages();
  return (
    <button
      type="button"
      onClick={() => setMessages((prev) => appendUser(prev, 'ping', new Date()))}
    >
      ADD
    </button>
  );
}

describe('ChatSessionProvider', () => {
  test('shares one conversation between its children', async () => {
    const { getByText, getByRole } = render(
      <ChatSessionProvider>
        <MessageCount />
        <AddMessage />
      </ChatSessionProvider>,
    );

    expect(getByText('COUNT: 1')).toBeInTheDocument();
    await setupUser().click(getByRole('button', { name: 'ADD' }));
    expect(getByText('COUNT: 2')).toBeInTheDocument();
  });

  test('useChatMessages throws outside the provider', () => {
    const consoleError = spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<MessageCount />)).toThrow(
      'useChatMessages must be used inside ChatSessionProvider',
    );

    consoleError.mockRestore();
  });
});
