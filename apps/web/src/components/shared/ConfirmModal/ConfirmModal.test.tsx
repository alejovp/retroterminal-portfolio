import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { ConfirmModal } from './ConfirmModal';

function renderConfirm() {
  const onConfirm = mock(() => {});
  const onCancel = mock(() => {});
  const result = render(
    <ConfirmModal
      title="CONFIRM_DELETION"
      message="Erase?"
      confirmLabel="DELETE"
      cancelLabel="KEEP"
      color="danger"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );

  return { ...result, onConfirm, onCancel };
}

describe('ConfirmModal', () => {
  test('shows the title, the message and the labels', () => {
    renderConfirm();

    expect(screen.getByRole('dialog', { name: 'CONFIRM_DELETION' })).toHaveTextContent('Erase?');
    expect(screen.getByRole('button', { name: 'DELETE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'KEEP' })).toBeInTheDocument();
  });

  test('calls onConfirm from the confirm button', async () => {
    const { user, onConfirm, onCancel } = renderConfirm();

    await user.click(screen.getByRole('button', { name: 'DELETE' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('calls onCancel from the cancel button and from Escape', async () => {
    const { user, onConfirm, onCancel } = renderConfirm();

    await user.click(screen.getByRole('button', { name: 'KEEP' }));
    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
