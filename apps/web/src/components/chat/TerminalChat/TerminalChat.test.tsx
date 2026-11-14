import { jsonResponse, render, screen, sseResponse, stubFetch } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { encodeChatEvent, type ChatStreamEvent } from '@portfolio/shared/chat-stream';
import { useChatMessages } from '../ChatSessionProvider/ChatSessionProvider';
import { TerminalChat } from './TerminalChat';

const input = () => screen.getByPlaceholderText('ENTER COMMAND...');

const done: ChatStreamEvent = { type: 'done', finishReason: 'stop', model: 'test/model' };

function openStream() {
  let streamController: ReadableStreamDefaultController<Uint8Array> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      streamController = controller;
    },
  });

  const send = (event: ChatStreamEvent) => {
    streamController?.enqueue(new TextEncoder().encode(encodeChatEvent(event)));
  };

  return { response: new Response(body), send };
}

function SessionProbe() {
  const [messages] = useChatMessages();

  return <div data-testid="session-roles">{messages.map((message) => message.role).join(',')}</div>;
}

describe('TerminalChat', () => {
  test('sends the message and shows the streamed reply', async () => {
    const calls = stubFetch(() =>
      sseResponse([{ type: 'delta', text: 'Hello from SYS_99' }, done]),
    );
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

  test('shows the reply details and the conversation token total', async () => {
    stubFetch(() =>
      sseResponse(
        [
          { type: 'delta', text: 'Hello' },
          {
            type: 'done',
            finishReason: 'stop',
            model: 'nvidia/nemotron-3.5-lightning:free',
            thinkingMs: 38000,
            usage: {
              inputTokens: 1834,
              outputTokens: 412,
              cachedInputTokens: 1500,
              reasoningTokens: 290,
            },
          },
        ],
        { pings: true },
      ),
    );
    const { user } = render(<TerminalChat />);

    expect(screen.queryByText(/TOKENS$/)).not.toBeInTheDocument();

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('THOUGHT FOR 38 S · NEMOTRON-3.5-LIGHTNING')).toBeInTheDocument();
    expect(
      screen.getByText('TOKENS: 1,834 IN (1,500 CACHED) / 412 OUT (290 REASONING)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText((_, element) => element?.textContent === 'Σ 2.25 k TOKENS'),
    ).toBeInTheDocument();
  });

  test('a done without usage shows the model line and no header total', async () => {
    stubFetch(() =>
      sseResponse([
        { type: 'delta', text: 'Hello' },
        { type: 'done', finishReason: 'stop', model: 'some-model' },
      ]),
    );
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('SOME-MODEL')).toBeInTheDocument();
    expect(screen.queryByText(/^TOKENS:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Σ/)).not.toBeInTheDocument();
  });

  test('a truncated reply with no text shows only its details and no error line', async () => {
    stubFetch(() => sseResponse([{ type: 'done', finishReason: 'length', model: 'test/model' }]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('[OUTPUT TRUNCATED: TOKEN LIMIT]')).toBeInTheDocument();
    expect(screen.getAllByText(/^SYS_99/)).toHaveLength(2);
    expect(screen.queryByText(/^ERR:/)).not.toBeInTheDocument();
    expect(screen.queryByText('> THINKING...')).not.toBeInTheDocument();
  });

  test('shows the thinking line while the reply has no text yet', async () => {
    stubFetch(() => sseResponse([], { pings: true }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('> THINKING...')).toBeInTheDocument();
  });

  test('stopping keeps the partial text and brings Send back', async () => {
    stubFetch(() => sseResponse([{ type: 'delta', text: 'Partial answer' }]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('Partial answer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'STOP' }));

    expect(screen.getByText('Partial answer')).toBeInTheDocument();
    expect(screen.getByText('[STOPPED]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'STOP' })).not.toBeInTheDocument();
    expect(screen.queryByText(/^ERR:/)).not.toBeInTheDocument();
  });

  test('stopping before any text shows only STOPPED', async () => {
    const calls = stubFetch(() => sseResponse([], { pings: true }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await screen.findByText('> THINKING...');
    await user.click(screen.getByRole('button', { name: 'STOP' }));

    expect(screen.getByText('[STOPPED]')).toBeInTheDocument();
    expect(screen.getAllByText(/^SYS_99/)).toHaveLength(2);
    expect(screen.queryByText('> THINKING...')).not.toBeInTheDocument();
    expect(screen.queryByText(/^ERR:/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();

    await user.type(input(), 'again{Enter}');

    expect(calls).toHaveLength(2);
  });

  test('a reply sent right after stopping gets only its own text', async () => {
    const firstReply = openStream();
    const secondReply = openStream();
    const replies = [firstReply.response, secondReply.response];
    stubFetch(() => replies.shift() ?? new Response(null, { status: 500 }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'first{Enter}');
    firstReply.send({ type: 'delta', text: 'First part' });
    await screen.findByText('First part');
    await user.click(screen.getByRole('button', { name: 'STOP' }));
    await user.type(input(), 'second{Enter}');
    await screen.findByText('> THINKING...');

    firstReply.send({ type: 'delta', text: ' LEAKED' });
    secondReply.send({ type: 'delta', text: 'Second reply' });
    secondReply.send(done);

    expect(await screen.findByText('Second reply')).toBeInTheDocument();
    expect(screen.getByText('First part')).toBeInTheDocument();
    expect(screen.queryByText(/LEAKED/)).not.toBeInTheDocument();
    expect(screen.getAllByText('[STOPPED]')).toHaveLength(1);
  });

  test('unmounting mid-reply drops the empty reply without STOPPED', async () => {
    stubFetch(() => sseResponse([], { pings: true }));
    const { user, rerender } = render(
      <>
        <SessionProbe />
        <TerminalChat />
      </>,
    );

    await user.type(input(), 'hello{Enter}');
    await screen.findByText('> THINKING...');

    expect(screen.getByTestId('session-roles').textContent).toBe('model,user,model');

    rerender(<SessionProbe />);

    expect(screen.getByTestId('session-roles').textContent).toBe('model,user');

    rerender(
      <>
        <SessionProbe />
        <TerminalChat />
      </>,
    );

    expect(screen.getByText('hello')).toBeInTheDocument();
    expect(screen.queryByText('[STOPPED]')).not.toBeInTheDocument();
    expect(screen.queryByText(/^ERR:/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  test('a finished reply without text survives unmounting', async () => {
    stubFetch(() => sseResponse([{ type: 'done', finishReason: 'length', model: 'test/model' }]));
    const { user, rerender } = render(
      <>
        <SessionProbe />
        <TerminalChat />
      </>,
    );

    await user.type(input(), 'hello{Enter}');
    await screen.findByText('[OUTPUT TRUNCATED: TOKEN LIMIT]');

    rerender(<SessionProbe />);

    expect(screen.getByTestId('session-roles').textContent).toBe('model,user,model');

    rerender(
      <>
        <SessionProbe />
        <TerminalChat />
      </>,
    );

    expect(screen.getByText('[OUTPUT TRUNCATED: TOKEN LIMIT]')).toBeInTheDocument();
  });

  test('pressing Enter while a reply is streaming sends nothing', async () => {
    const calls = stubFetch(() => sseResponse([{ type: 'delta', text: 'Partial' }]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'first{Enter}');
    await screen.findByText('Partial');
    await user.type(input(), 'second{Enter}');

    expect(calls).toHaveLength(1);
    expect(screen.queryByText('second')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'STOP' })).toBeInTheDocument();
  });

  test('an error event after text keeps the text and adds the connection lost line', async () => {
    stubFetch(() =>
      sseResponse([
        { type: 'delta', text: 'Partial answer' },
        { type: 'error', error: 'UPSTREAM_ERROR' },
      ]),
    );
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('ERR: CONNECTION_LOST.')).toBeInTheDocument();
    expect(screen.getByText('Partial answer')).toBeInTheDocument();
  });

  test('a reply that ends without any event shows the retry line', async () => {
    stubFetch(() => sseResponse([], { endWithoutDone: true }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('ERR: CONNECTION_LOST. PLEASE RETRY.')).toBeInTheDocument();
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
    const calls = stubFetch(() => sseResponse([done]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), '   {Enter}');

    expect(calls).toHaveLength(0);
  });
});
