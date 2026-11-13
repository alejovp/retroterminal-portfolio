import React, { useState } from 'react';
import { render as plainRender } from '@testing-library/react';
import { render, screen, waitFor } from '@tests/test-utils';
import { describe, expect, spyOn, test } from 'bun:test';
import { useModal } from './ModalProvider';

const ConfirmHarness: React.FC = () => {
  const { confirm } = useModal();
  const [answer, setAnswer] = useState('none');

  const askToConfirm = async () => {
    const confirmed = await confirm({ title: 'ARE_YOU_SURE', message: 'Proceed?' });

    setAnswer(String(confirmed));
  };

  return (
    <>
      <button
        type="button"
        onClick={askToConfirm}
      >
        ASK
      </button>
      <output>{answer}</output>
    </>
  );
};

const PickerHarness: React.FC = () => {
  const { openModal } = useModal();
  const [picked, setPicked] = useState('none');

  const pickColour = async () => {
    const colour = await openModal<string>({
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
    });

    setPicked(colour);
  };

  return (
    <>
      <button
        type="button"
        onClick={pickColour}
      >
        PICK
      </button>
      <output>{picked}</output>
    </>
  );
};

describe('ModalProvider', () => {
  test('confirm resolves true when confirmed', async () => {
    const { user } = render(<ConfirmHarness />);

    await user.click(screen.getByRole('button', { name: 'ASK' }));

    expect(screen.getByRole('dialog', { name: 'ARE_YOU_SURE' })).toHaveTextContent('Proceed?');

    await user.click(screen.getByRole('button', { name: 'CONFIRM' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('true');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('confirm resolves false when cancelled', async () => {
    const { user } = render(<ConfirmHarness />);

    await user.click(screen.getByRole('button', { name: 'ASK' }));
    await user.click(screen.getByRole('button', { name: 'CANCEL' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('false');
    });
  });

  test('confirm resolves false when dismissed with Escape', async () => {
    const { user } = render(<ConfirmHarness />);

    await user.click(screen.getByRole('button', { name: 'ASK' }));
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('false');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('openModal resolves with the value given to close', async () => {
    const { user } = render(<PickerHarness />);

    await user.click(screen.getByRole('button', { name: 'PICK' }));
    await user.click(screen.getByRole('button', { name: 'CYAN' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('cyan');
    });
  });

  test('openModal resolves with the dismiss value on Escape', async () => {
    const { user } = render(<PickerHarness />);

    await user.click(screen.getByRole('button', { name: 'PICK' }));
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('dismissed');
    });
  });

  test('useModal throws outside the provider', () => {
    spyOn(console, 'error').mockImplementation(() => {});

    expect(() => plainRender(<ConfirmHarness />)).toThrow(
      'useModal must be used inside ModalProvider',
    );
  });
});
