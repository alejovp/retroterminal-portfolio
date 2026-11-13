import React from 'react';
import { act, screen, waitFor } from '@tests/test-utils';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'bun:test';
import { confirmModal, openModal } from './open-modal';

async function openInAct<Result>(open: () => Promise<Result>) {
  const opened: { result?: Promise<Result> } = {};

  await act(async () => {
    opened.result = open();
  });

  if (!opened.result) {
    throw new Error('Modal was not opened');
  }

  return opened.result;
}

describe('confirmModal', () => {
  test('resolves true when confirmed and removes the dialog', async () => {
    const user = userEvent.setup();
    const answer = openInAct(() => confirmModal({ title: 'ARE_YOU_SURE', message: 'Proceed?' }));

    const dialog = await screen.findByRole('dialog', { name: 'ARE_YOU_SURE' });

    expect(dialog).toHaveTextContent('Proceed?');

    await user.click(screen.getByRole('button', { name: 'CONFIRM' }));

    expect(await answer).toBe(true);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('resolves false when cancelled', async () => {
    const user = userEvent.setup();
    const answer = openInAct(() => confirmModal({ title: 'ARE_YOU_SURE', message: 'Proceed?' }));

    await user.click(await screen.findByRole('button', { name: 'CANCEL' }));

    expect(await answer).toBe(false);
  });

  test('resolves false when dismissed with Escape', async () => {
    const user = userEvent.setup();
    const answer = openInAct(() => confirmModal({ title: 'ARE_YOU_SURE', message: 'Proceed?' }));

    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    expect(await answer).toBe(false);
  });

  test('uses custom labels', async () => {
    const user = userEvent.setup();
    const answer = openInAct(() =>
      confirmModal({
        title: 'CONFIRM_DELETION',
        message: 'Erase?',
        confirmLabel: 'DELETE',
        cancelLabel: 'KEEP',
        color: 'danger',
      }),
    );

    expect(await screen.findByRole('button', { name: 'KEEP' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'DELETE' }));

    expect(await answer).toBe(true);
  });
});

describe('openModal', () => {
  test('resolves with the value given to close', async () => {
    const user = userEvent.setup();
    const picked = openInAct(() =>
      openModal<string>({
        title: 'PICK_COLOUR',
        dismissValue: 'dismissed',
        render: (close) => (
          <button
            type="button"
            onClick={() => close('cyan')}
          >
            CYAN
          </button>
        ),
      }),
    );

    await user.click(await screen.findByRole('button', { name: 'CYAN' }));

    expect(await picked).toBe('cyan');
  });

  test('resolves with the dismiss value on Escape', async () => {
    const user = userEvent.setup();
    const picked = openInAct(() =>
      openModal<string>({
        title: 'PICK_COLOUR',
        dismissValue: 'dismissed',
        render: () => <p>Choose one</p>,
      }),
    );

    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    expect(await picked).toBe('dismissed');
  });
});
