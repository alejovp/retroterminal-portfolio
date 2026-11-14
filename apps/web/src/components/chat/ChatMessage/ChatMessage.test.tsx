import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { ChatMessage } from './ChatMessage';

const timestamp = new Date(2026, 10, 12, 9, 30);

describe('ChatMessage', () => {
  test('shows the sender, the time and the message', () => {
    render(
      <ChatMessage
        align="right"
        color="amber"
        sender="USER"
        timestamp={timestamp}
        message="hello"
      />,
    );

    expect(screen.getByText('hello')).toBeInTheDocument();
    const time = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    expect(screen.getByText(`USER [${time}]`)).toBeInTheDocument();
  });

  test('aligns and colours the bubble from its props', () => {
    const { container } = render(
      <ChatMessage
        align="left"
        color="green"
        sender="SYS_99"
        timestamp={timestamp}
        message="hi there"
      />,
    );

    const row = container.firstElementChild;
    const bubble = row?.firstElementChild;

    expect(row?.className).toContain('justify-start');
    expect(bubble?.className).toContain('text-green-500');
    expect(bubble?.className).toContain('rounded-bl-lg');
  });

  test('a right-aligned amber bubble sits at the end', () => {
    const { container } = render(
      <ChatMessage
        align="right"
        color="amber"
        sender="USER"
        timestamp={timestamp}
        message="hello"
      />,
    );

    const row = container.firstElementChild;

    expect(row?.className).toContain('justify-end');
    expect(row?.firstElementChild?.className).toContain('text-[#ffb000]');
  });

  test('renders footer lines under the message in order', () => {
    render(
      <ChatMessage
        align="left"
        color="green"
        sender="SYS_99"
        timestamp={timestamp}
        message="answer"
        footerLines={['FIRST LINE', 'SECOND LINE']}
      />,
    );

    const message = screen.getByText('answer');
    const first = screen.getByText('FIRST LINE');
    const second = screen.getByText('SECOND LINE');

    expect(message.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('renders no footer without footer lines', () => {
    const { container, rerender } = render(
      <ChatMessage
        align="left"
        color="green"
        sender="SYS_99"
        timestamp={timestamp}
        message="answer"
      />,
    );
    const bubble = container.firstElementChild?.firstElementChild;

    expect(bubble?.children.length).toBe(2);

    rerender(
      <ChatMessage
        align="left"
        color="green"
        sender="SYS_99"
        timestamp={timestamp}
        message="answer"
        footerLines={[]}
      />,
    );

    expect(bubble?.children.length).toBe(2);
  });
});
