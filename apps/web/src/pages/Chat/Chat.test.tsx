import { render, screen, stubReducedMotion } from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { GREETING } from '@/services/chat-session';
import { Chat } from './Chat';

describe('Chat', () => {
  beforeEach(() => stubReducedMotion(true));

  test('opens the terminal chat with the greeting', () => {
    render(<Chat />);

    expect(screen.getByText(/UPLINK_ESTABLISHED/)).toBeInTheDocument();
    expect(screen.getByText(GREETING)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('ENTER COMMAND...')).toBeInTheDocument();
  });

  test('warns under the terminal that the AI can make mistakes', () => {
    render(<Chat />);

    expect(
      screen.getByText('/// SYSTEM_99 IS AN AI AND CAN MAKE MISTAKES. CHECK IMPORTANT INFO.'),
    ).toBeInTheDocument();
  });
});
