import React from 'react';
import { act, screen, waitFor } from '@tests/test-utils';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'bun:test';
import { Modal } from './Modal';
import { ModalClosedError, closeAllModals, openModal, type ModalControlProps } from './open-modal';

interface ColourPickerProps extends ModalControlProps<string> {
  title: string;
}

const ColourPicker: React.FC<ColourPickerProps> = ({ onResolve, onReject, title }) => (
  <Modal
    title={title}
    onDismiss={() => onResolve('dismissed')}
  >
    <button
      type="button"
      onClick={() => onResolve('cyan')}
    >
      CYAN
    </button>
    <button
      type="button"
      onClick={() => onReject(new Error('picker failed'))}
    >
      FAIL
    </button>
  </Modal>
);

interface NestingModalProps extends ModalControlProps<string> {}

const NestingModal: React.FC<NestingModalProps> = ({ onResolve }) => {
  const openInner = async () => {
    const innerColour = await openModal(ColourPicker, { title: 'INNER' });

    if (innerColour === 'dismissed') {
      return;
    }

    onResolve(`outer got ${innerColour}`);
  };

  return (
    <Modal
      title="OUTER"
      onDismiss={() => onResolve('outer dismissed')}
    >
      <button
        type="button"
        onClick={openInner}
      >
        OPEN_INNER
      </button>
    </Modal>
  );
};

async function openInAct<Result>(open: () => Promise<Result>) {
  const opened: { result?: Promise<Result> } = {};

  await act(async () => {
    opened.result = open();
  });

  if (!opened.result) {
    throw new Error('Modal was not opened');
  }

  return { result: opened.result };
}

describe('openModal', () => {
  test('renders the component with its props', async () => {
    const user = userEvent.setup();
    const { result: picked } = await openInAct(() =>
      openModal(ColourPicker, { title: 'PICK_COLOUR' }),
    );

    expect(await screen.findByRole('dialog', { name: 'PICK_COLOUR' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'CYAN' }));

    expect(await picked).toBe('cyan');
  });

  test('removes the component once settled', async () => {
    const user = userEvent.setup();
    const { result: picked } = await openInAct(() =>
      openModal(ColourPicker, { title: 'PICK_COLOUR' }),
    );

    await user.click(await screen.findByRole('button', { name: 'CYAN' }));
    await picked;

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('rejects when the component calls onReject', async () => {
    const user = userEvent.setup();
    const { result: picked } = await openInAct(() =>
      openModal(ColourPicker, { title: 'PICK_COLOUR' }),
    );

    const outcome = picked.then(
      () => 'resolved',
      (error: Error) => error.message,
    );

    await user.click(await screen.findByRole('button', { name: 'FAIL' }));

    expect(await outcome).toBe('picker failed');
  });

  test('a modal can open another, and Escape only closes the top one', async () => {
    const user = userEvent.setup();
    const { result: outer } = await openInAct(() => openModal(NestingModal, {}));

    await user.click(await screen.findByRole('button', { name: 'OPEN_INNER' }));
    await screen.findByRole('dialog', { name: 'INNER' });

    expect(screen.getAllByRole('dialog')).toHaveLength(2);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'INNER' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('dialog', { name: 'OUTER' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'OPEN_INNER' }));
    await user.click(await screen.findByRole('button', { name: 'CYAN' }));

    expect(await outer).toBe('outer got cyan');
  });

  test('closeAllModals rejects every open modal with ModalClosedError and removes them', async () => {
    const { result: first } = await openInAct(() => openModal(ColourPicker, { title: 'FIRST' }));
    const { result: second } = await openInAct(() => openModal(ColourPicker, { title: 'SECOND' }));

    const firstOutcome = first.then(
      () => 'resolved',
      (error: unknown) => error,
    );
    const secondOutcome = second.then(
      () => 'resolved',
      (error: unknown) => error,
    );

    expect(screen.getAllByRole('dialog')).toHaveLength(2);

    await act(async () => {
      closeAllModals();
    });

    expect(await firstOutcome).toBeInstanceOf(ModalClosedError);
    expect(await secondOutcome).toBeInstanceOf(ModalClosedError);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  test('closeAllModals leaves already settled modals alone', async () => {
    const user = userEvent.setup();
    const { result: picked } = await openInAct(() => openModal(ColourPicker, { title: 'PICK' }));

    await user.click(await screen.findByRole('button', { name: 'CYAN' }));

    expect(await picked).toBe('cyan');

    await act(async () => {
      closeAllModals();
    });

    expect(await picked).toBe('cyan');
  });
});
