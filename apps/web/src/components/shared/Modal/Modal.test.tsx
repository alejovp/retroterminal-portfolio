import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { Modal } from './Modal';

describe('Modal', () => {
  test('is a dialog named by its title and takes focus', () => {
    render(
      <Modal
        title="CONFIRM_DELETION"
        onDismiss={() => {}}
      >
        Body
      </Modal>,
    );

    const dialog = screen.getByRole('dialog', { name: 'CONFIRM_DELETION' });

    expect(dialog).toHaveTextContent('Body');
    expect(dialog).toHaveFocus();
  });

  test('dismisses on Escape', async () => {
    const onDismiss = mock(() => {});
    const { user } = render(
      <Modal
        title="TITLE"
        onDismiss={onDismiss}
      >
        Body
      </Modal>,
    );

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('dismisses on a backdrop click but not on a click inside', async () => {
    const onDismiss = mock(() => {});
    const { user } = render(
      <Modal
        title="TITLE"
        onDismiss={onDismiss}
      >
        Body
      </Modal>,
    );

    await user.click(screen.getByText('Body'));

    expect(onDismiss).not.toHaveBeenCalled();

    const backdrop = screen.getByRole('dialog').parentElement;

    if (!backdrop) {
      throw new Error('Modal backdrop not found');
    }

    await user.click(backdrop);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('Escape only dismisses the top modal when modals are nested', async () => {
    const dismissOuter = mock(() => {});
    const dismissInner = mock(() => {});
    const { user } = render(
      <Modal
        title="OUTER"
        onDismiss={dismissOuter}
      >
        <Modal
          title="INNER"
          onDismiss={dismissInner}
        >
          Inner body
        </Modal>
      </Modal>,
    );

    await user.keyboard('{Escape}');

    expect(dismissInner).toHaveBeenCalledTimes(1);
    expect(dismissOuter).not.toHaveBeenCalled();
  });

  test('gives focus back to the element focused before it opened', () => {
    const { rerender } = render(<button type="button">OPENER</button>);

    const opener = screen.getByRole('button', { name: 'OPENER' });

    opener.focus();

    rerender(
      <>
        <button type="button">OPENER</button>
        <Modal
          title="TITLE"
          onDismiss={() => {}}
        >
          Body
        </Modal>
      </>,
    );

    expect(screen.getByRole('dialog')).toHaveFocus();

    rerender(<button type="button">OPENER</button>);

    expect(opener).toHaveFocus();
  });

  test('a nested modal is drawn inside the outer modal layer', () => {
    render(
      <Modal
        title="OUTER"
        onDismiss={() => {}}
      >
        <Modal
          title="INNER"
          onDismiss={() => {}}
        >
          Inner body
        </Modal>
      </Modal>,
    );

    const outerBackdrop = screen.getByRole('dialog', { name: 'OUTER' }).parentElement;
    const innerDialog = screen.getByRole('dialog', { name: 'INNER' });

    expect(outerBackdrop?.contains(innerDialog)).toBe(true);
  });
});
