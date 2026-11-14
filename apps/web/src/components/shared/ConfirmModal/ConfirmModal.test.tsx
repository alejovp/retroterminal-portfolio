import { act, render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { openModal } from '@/components/shared/Modal/open-modal';
import { ConfirmModal } from './ConfirmModal';

function renderConfirm() {
  const onResolve = mock((_confirmed: boolean) => {});
  const result = render(
    <ConfirmModal
      onResolve={onResolve}
      onReject={() => {}}
      title="CONFIRM_DELETION"
      message="Erase?"
      confirmLabel="DELETE"
      cancelLabel="KEEP"
      color="danger"
    />,
  );

  return { ...result, onResolve };
}

describe('ConfirmModal', () => {
  test('shows the title, the message and the labels', () => {
    renderConfirm();

    expect(screen.getByRole('dialog', { name: 'CONFIRM_DELETION' })).toHaveTextContent('Erase?');
    expect(screen.getByRole('button', { name: 'DELETE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'KEEP' })).toBeInTheDocument();
  });

  test('resolves true on confirm and false on cancel or Escape', async () => {
    const { user, onResolve } = renderConfirm();

    await user.click(screen.getByRole('button', { name: 'DELETE' }));
    await user.click(screen.getByRole('button', { name: 'KEEP' }));
    await user.keyboard('{Escape}');

    expect(onResolve.mock.calls).toEqual([[true], [false], [false]]);
  });

  test('works through openModal', async () => {
    const opened: { answer?: Promise<boolean | undefined> } = {};

    await act(async () => {
      opened.answer = openModal(ConfirmModal, { title: 'ARE_YOU_SURE', message: 'Proceed?' });
    });

    const { user } = render(<></>);

    await user.click(await screen.findByRole('button', { name: 'CONFIRM' }));

    expect(await opened.answer).toBe(true);
  });
});
