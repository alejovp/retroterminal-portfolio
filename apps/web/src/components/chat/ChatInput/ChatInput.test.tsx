import { describe, expect, it, mock } from 'bun:test';
import React from 'react';
import { MAX_USER_CHARS } from '@portfolio/shared/limits';
import { render, screen } from '@tests/test-utils';
import { ChatInput } from './ChatInput';

describe('ChatInput', () => {
  it('sends the text as typed and clears the field', async () => {
    const onSend = mock();
    const { user } = render(
      <ChatInput
        busy={false}
        onSend={onSend}
        onStop={() => {}}
      />,
    );
    const field = screen.getByPlaceholderText('ENTER COMMAND...');

    await user.type(field, 'hello there{Enter}');

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith('hello there');
    expect((field as HTMLInputElement).value).toBe('');
  });

  it('ignores blank input', async () => {
    const onSend = mock();
    const { user } = render(
      <ChatInput
        busy={false}
        onSend={onSend}
        onStop={() => {}}
      />,
    );

    await user.type(screen.getByPlaceholderText('ENTER COMMAND...'), '   {Enter}');

    expect(onSend).not.toHaveBeenCalled();
  });

  it('shows STOP while busy and calls onStop', async () => {
    const onStop = mock();
    const { user } = render(
      <ChatInput
        busy
        onSend={() => {}}
        onStop={onStop}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'STOP' }));

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('Enter does nothing while busy', async () => {
    const onSend = mock();
    const { user } = render(
      <ChatInput
        busy
        onSend={onSend}
        onStop={() => {}}
      />,
    );
    const field = screen.getByPlaceholderText('ENTER COMMAND...');

    await user.type(field, 'next{Enter}');

    expect(onSend).not.toHaveBeenCalled();
    expect((field as HTMLInputElement).value).toBe('next');
  });

  it('limits the input to MAX_USER_CHARS', () => {
    render(
      <ChatInput
        busy={false}
        onSend={() => {}}
        onStop={() => {}}
      />,
    );

    expect(screen.getByPlaceholderText('ENTER COMMAND...').getAttribute('maxlength')).toBe(
      String(MAX_USER_CHARS),
    );
  });
});
