import { setupDom } from '../../../../tests/dom';
import { afterEach, describe, expect, test } from 'bun:test';
import { render } from '@testing-library/react';
import { jsonResponse, setupUser, stubFetch } from '../../../../tests/render';
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import { TerminalChat } from './TerminalChat';

setupDom();

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
});

function renderChat() {
  return render(
    <ChatSessionProvider>
      <TerminalChat />
    </ChatSessionProvider>,
  );
}

async function send(getByPlaceholderText: (text: string) => HTMLElement, text: string) {
  const user = setupUser();
  await user.type(getByPlaceholderText('ENTER COMMAND...'), text);
  await user.keyboard('{Enter}');
}

describe('TerminalChat', () => {
  test('sends the message and shows the streamed reply', async () => {
    const stub = stubFetch(() => new Response('Hello from SYS_99'));
    restoreFetch = stub.restore;
    const { getByPlaceholderText, findByText, getByText } = renderChat();

    await send(getByPlaceholderText, 'who are you?');

    expect(await findByText('Hello from SYS_99')).toBeInTheDocument();
    expect(getByText('who are you?')).toBeInTheDocument();
    expect(stub.calls[0].url).toEndWith('/api/chat');
    expect(JSON.parse(stub.calls[0].body)).toEqual({
      messages: [{ role: 'user', content: 'who are you?' }],
    });
    expect(getByPlaceholderText('ENTER COMMAND...')).toHaveValue('');
  });

  test('shows the rate limit line when the API refuses', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'RATE_LIMITED' }, 429)).restore;
    const { getByPlaceholderText, findByText } = renderChat();

    await send(getByPlaceholderText, 'hello');

    expect(await findByText('ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.')).toBeInTheDocument();
  });

  test('shows the rejected input line for invalid input', async () => {
    restoreFetch = stubFetch(() => jsonResponse({ error: 'INVALID_INPUT' }, 400)).restore;
    const { getByPlaceholderText, findByText } = renderChat();

    await send(getByPlaceholderText, 'hello');

    expect(await findByText('ERR: INPUT_REJECTED.')).toBeInTheDocument();
  });

  test('does not send a blank message', async () => {
    const stub = stubFetch(() => new Response('unused'));
    restoreFetch = stub.restore;
    const { getByPlaceholderText } = renderChat();

    await send(getByPlaceholderText, '   ');

    expect(stub.calls).toHaveLength(0);
  });
});
