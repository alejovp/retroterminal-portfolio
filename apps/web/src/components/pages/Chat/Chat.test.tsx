import { setupDom } from '../../../../tests/dom';
import { describe, expect, test } from 'bun:test';
import { render } from '@testing-library/react';
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import { GREETING } from '@/services/chat-session';
import { Chat } from './Chat';

setupDom();

describe('Chat', () => {
  test('opens the terminal chat with the greeting', () => {
    const { getByText, getByPlaceholderText } = render(
      <ChatSessionProvider>
        <Chat />
      </ChatSessionProvider>,
    );

    expect(getByText(/UPLINK_ESTABLISHED/)).toBeInTheDocument();
    expect(getByText(GREETING)).toBeInTheDocument();
    expect(getByPlaceholderText('ENTER COMMAND...')).toBeInTheDocument();
  });
});
