import {
  act,
  jsonResponse,
  render,
  screen,
  sseResponse,
  stubAnimationFrames,
  stubFetch,
  stubReducedMotion,
  waitFor,
} from '@tests/test-utils';
import { beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { encodeChatEvent, type ChatStreamEvent } from '@portfolio/shared/chat-stream';
import { GREETING } from '@/services/chat-session';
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

function scrollsWhileTextIsShown(text: string): () => number {
  let scrollCount = 0;

  spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {
    if (document.body.textContent?.includes(text)) {
      scrollCount += 1;
    }
  });

  return () => scrollCount;
}

describe('TerminalChat', () => {
  beforeEach(() => stubReducedMotion(true));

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

    await screen.findByRole('button', { name: 'Send' });

    expect(screen.getByText('Second reply')).toBeInTheDocument();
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

  test('invites the visitor back at the reset time when the daily quota is used up', async () => {
    const resetsAt = 1795910400000;
    const resetTime = new Date(resetsAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    stubFetch(() => sseResponse([{ type: 'error', error: 'QUOTA_EXCEEDED', resetsAt }]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText(/^ERR: DAILY_QUOTA_REACHED\./)).toHaveTextContent(resetTime);
  });

  test('invites the visitor back later when the quota reset time is unknown', async () => {
    stubFetch(() => sseResponse([{ type: 'error', error: 'QUOTA_EXCEEDED' }]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText(/^ERR: DAILY_QUOTA_REACHED\./)).toHaveTextContent(
      'COME BACK LATER',
    );
  });

  test('shows the rejected input line for invalid input', async () => {
    stubFetch(() => jsonResponse({ error: 'INVALID_INPUT' }, 400));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');

    expect(await screen.findByText('ERR: INPUT_REJECTED.')).toBeInTheDocument();
  });

  test('scrolls the error line into view when an error replaces the thinking line', async () => {
    const scrollsWithBubbleShown = scrollsWhileTextIsShown('ERR: CONNECTION_LOST. PLEASE RETRY.');
    stubFetch(() => sseResponse([], { endWithoutDone: true }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await screen.findByText('ERR: CONNECTION_LOST. PLEASE RETRY.');

    expect(scrollsWithBubbleShown()).toBeGreaterThan(0);
  });

  test('scrolls the stopped line into view when STOP comes before any text', async () => {
    const scrollsWithBubbleShown = scrollsWhileTextIsShown('[STOPPED]');
    stubFetch(() => sseResponse([], { pings: true }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await screen.findByText('> THINKING...');
    await user.click(screen.getByRole('button', { name: 'STOP' }));

    expect(screen.getByText('[STOPPED]')).toBeInTheDocument();
    expect(scrollsWithBubbleShown()).toBeGreaterThan(0);
  });

  test('does not send a blank message', async () => {
    const calls = stubFetch(() => sseResponse([done]));
    const { user } = render(<TerminalChat />);

    await user.type(input(), '   {Enter}');

    expect(calls).toHaveLength(0);
  });
});

const LONG_REPLY = 'ABCDEFGHIJ'.repeat(20);

const detailedDone: ChatStreamEvent = {
  type: 'done',
  finishReason: 'stop',
  model: 'test/model',
  thinkingMs: 1000,
};

function shownReplyText(): string {
  const shownTexts = document.querySelectorAll('.whitespace-pre-wrap');

  return shownTexts[shownTexts.length - 1]?.textContent ?? '';
}

async function flushStream() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('TerminalChat typewriter', () => {
  beforeEach(() => stubReducedMotion(false));

  test('types the greeting on the first mount and shows it in full after a remount', () => {
    const frames = stubAnimationFrames();
    const { rerender } = render(<TerminalChat />);

    expect(screen.queryByText(GREETING)).not.toBeInTheDocument();

    frames.advance(5000);

    expect(screen.getByText(GREETING)).toBeInTheDocument();

    rerender(<></>);
    rerender(<TerminalChat />);

    expect(screen.getByText(GREETING)).toBeInTheDocument();
  });

  test('sending a message shows the rest of the greeting at once', async () => {
    const frames = stubAnimationFrames();
    const reply = openStream();
    stubFetch(() => reply.response);
    const { user } = render(<TerminalChat />);

    frames.advance(100);

    expect(screen.queryByText(GREETING)).not.toBeInTheDocument();

    await user.type(input(), 'hello{Enter}');

    expect(screen.getByText(GREETING)).toBeInTheDocument();
  });

  test('shows the details lines only after the reply is typed', async () => {
    const frames = stubAnimationFrames();
    const reply = openStream();
    const calls = stubFetch(() => reply.response);
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));
    reply.send({ type: 'delta', text: LONG_REPLY });
    reply.send(detailedDone);
    await flushStream();
    frames.advance(100);

    expect(screen.queryByText('THOUGHT FOR 1 S · MODEL')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'STOP' })).toBeInTheDocument();

    frames.advance(5000);

    expect(screen.getByText('THOUGHT FOR 1 S · MODEL')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  test('STOP while typing keeps the shown text, even after the stream ended', async () => {
    const frames = stubAnimationFrames();
    const firstReply = openStream();
    const secondReply = openStream();
    const replies = [firstReply.response, secondReply.response];
    const calls = stubFetch(() => replies.shift() ?? new Response(null, { status: 500 }));
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));
    firstReply.send({ type: 'delta', text: LONG_REPLY });
    firstReply.send(detailedDone);
    await flushStream();
    frames.advance(200);
    await user.click(screen.getByRole('button', { name: 'STOP' }));

    expect(screen.getByText('[STOPPED]')).toBeInTheDocument();

    const shownText = shownReplyText();

    expect(shownText.length).toBeGreaterThan(0);
    expect(shownText.length).toBeLessThan(LONG_REPLY.length);
    expect(LONG_REPLY.startsWith(shownText)).toBe(true);

    await user.type(input(), 'next{Enter}');
    await waitFor(() => expect(calls).toHaveLength(2));

    expect(JSON.parse(calls[1].body).messages).toEqual([
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: shownText },
      { role: 'user', content: 'next' },
    ]);
  });

  test('an error partway is shown after the received text is typed', async () => {
    const frames = stubAnimationFrames();
    const reply = openStream();
    const calls = stubFetch(() => reply.response);
    const { user } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));
    reply.send({ type: 'delta', text: LONG_REPLY });
    reply.send({ type: 'error', error: 'UPSTREAM_ERROR' });
    await flushStream();
    frames.advance(100);

    expect(screen.queryByText('ERR: CONNECTION_LOST.')).not.toBeInTheDocument();

    frames.advance(5000);

    expect(screen.getByText('ERR: CONNECTION_LOST.')).toBeInTheDocument();
    expect(screen.getByText(LONG_REPLY)).toBeInTheDocument();
  });

  test('leaving while an error waits for typing keeps the text and the error line', async () => {
    const frames = stubAnimationFrames();
    const reply = openStream();
    const calls = stubFetch(() => reply.response);
    const { user, rerender } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));
    reply.send({ type: 'delta', text: LONG_REPLY });
    reply.send({ type: 'error', error: 'UPSTREAM_ERROR' });
    await flushStream();
    frames.advance(100);
    rerender(<></>);
    rerender(<TerminalChat />);

    expect(screen.getByText(LONG_REPLY)).toBeInTheDocument();
    expect(screen.getAllByText('ERR: CONNECTION_LOST.')).toHaveLength(1);
  });

  test('leaving mid-typing keeps the full reply with its details', async () => {
    const frames = stubAnimationFrames();
    const reply = openStream();
    const calls = stubFetch(() => reply.response);
    const { user, rerender } = render(<TerminalChat />);

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));
    reply.send({ type: 'delta', text: LONG_REPLY });
    reply.send(detailedDone);
    await flushStream();
    frames.advance(100);
    rerender(<></>);
    rerender(<TerminalChat />);

    expect(screen.getByText(LONG_REPLY)).toBeInTheDocument();
    expect(screen.getByText('THOUGHT FOR 1 S · MODEL')).toBeInTheDocument();
    expect(screen.queryByText('[STOPPED]')).not.toBeInTheDocument();
  });

  test('streaming a reply follows the bottom without a smooth scroll per delta', async () => {
    const frames = stubAnimationFrames();
    const scrollIntoView = spyOn(Element.prototype, 'scrollIntoView');
    const reply = openStream();
    const calls = stubFetch(() => reply.response);
    const { user } = render(<TerminalChat />);

    const smoothScrollCount = () =>
      scrollIntoView.mock.calls.filter(([options]) => {
        return typeof options === 'object' && options.behavior === 'smooth';
      }).length;
    const instantScrollCount = () =>
      scrollIntoView.mock.calls.filter(([options]) => {
        return typeof options === 'object' && options.block === 'end';
      }).length;

    await user.type(input(), 'hello{Enter}');
    await waitFor(() => expect(calls).toHaveLength(1));

    const smoothScrollsForAddedMessages = smoothScrollCount();

    for (const chunk of ['First part. ', 'Second part. ', 'Third part. ', 'Fourth part.']) {
      reply.send({ type: 'delta', text: chunk });
      await flushStream();
      frames.advance(100);
    }

    expect(smoothScrollCount()).toBe(smoothScrollsForAddedMessages);
    expect(instantScrollCount()).toBeGreaterThan(0);
  });
});
