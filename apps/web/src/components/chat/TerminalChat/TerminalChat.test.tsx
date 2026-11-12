import { jsonResponse, render, screen, stubFetch } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { STREAM_HEARTBEAT } from '@portfolio/shared/limits';
import { TerminalChat } from './TerminalChat';

const input = () => screen.getByPlaceholderText('ENTER COMMAND...');

describe('TerminalChat', () => {
  test('sends the message and shows the streamed reply', async () => {
    const calls = stubFetch(() => new Response('Hello from SYS_99'));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'who are you?{Enter}');

    expect(await screen.findByText('Hello from SYS_99')).toBeInTheDocument();
    expect(screen.getByText('who are you?')).toBeInTheDocument();
    expect(calls[0].url).toEndWith('/api/chat');
    expect(JSON.parse(calls[0].body)).toEqual({
      messages: [{ role: 'user', content: 'who are you?' }],
    });
    expect(input()).toHaveValue('');
  });

  test('shows the thinking line while the reply has no text yet', async () => {
    stubFetch(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(STREAM_HEARTBEAT));
            },
          }),
        ),
    );
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('> THINKING...')).toBeInTheDocument();
  });

  test('shows the rate limit line when the API refuses', async () => {
    stubFetch(() => jsonResponse({ error: 'RATE_LIMITED' }, 429));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(
      await screen.findByText('ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.'),
    ).toBeInTheDocument();
  });

  test('shows the rejected input line for invalid input', async () => {
    stubFetch(() => jsonResponse({ error: 'INVALID_INPUT' }, 400));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('ERR: INPUT_REJECTED.')).toBeInTheDocument();
  });

  test('does not send a blank message', async () => {
    const calls = stubFetch(() => new Response('unused'));
    const { user } = render(<TerminalChat />);

    await user.type(input(), '   {Enter}');

    expect(calls).toHaveLength(0);
  });
});
