import { render, screen } from '@tests/test-utils';
import { describe, expect, spyOn, test } from 'bun:test';
import { render as renderWithoutProviders } from '@testing-library/react';
import { appendUser } from '@/services/chat-session';
import {
  ChatSessionProvider,
  useChatMessages,
  useGreetingNotShownYet,
} from './ChatSessionProvider';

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

function GreetingProbe() {
  return <div>{String(useGreetingNotShownYet())}</div>;
}

describe('ChatSessionProvider', () => {
  test('shares one conversation between its children', async () => {
    const { user } = render(
      <ChatSessionProvider>
        <MessageCount />
        <AddMessage />
      </ChatSessionProvider>,
    );

    expect(screen.getByText('COUNT: 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ADD' }));
    expect(screen.getByText('COUNT: 2')).toBeInTheDocument();
  });

  test('useChatMessages throws outside the provider', () => {
    spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderWithoutProviders(<MessageCount />)).toThrow(
      'useChatMessages must be used inside ChatSessionProvider',
    );
  });

  test('useGreetingNotShownYet is true on the first mount only', () => {
    const { rerender } = render(
      <ChatSessionProvider>
        <GreetingProbe />
      </ChatSessionProvider>,
    );

    expect(screen.getByText('true')).toBeInTheDocument();

    rerender(<ChatSessionProvider>{null}</ChatSessionProvider>);
    rerender(
      <ChatSessionProvider>
        <GreetingProbe />
      </ChatSessionProvider>,
    );

    expect(screen.getByText('false')).toBeInTheDocument();
  });
});
