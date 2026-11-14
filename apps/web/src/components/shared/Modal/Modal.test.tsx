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

  test('Tab and Shift+Tab keep focus inside the modal', async () => {
    const { user } = render(
      <>
        <button type="button">BEHIND</button>
        <Modal
          title="TITLE"
          onDismiss={() => {}}
        >
          <button type="button">FIRST</button>
          <button type="button">LAST</button>
        </Modal>
      </>,
    );

    const first = screen.getByRole('button', { name: 'FIRST' });
    const last = screen.getByRole('button', { name: 'LAST' });

    await user.tab();

    expect(first).toHaveFocus();

    await user.tab();

    expect(last).toHaveFocus();

    await user.tab();

    expect(first).toHaveFocus();

    await user.tab({ shift: true });

    expect(last).toHaveFocus();
  });

  test('Tab skips controls that cannot take focus at the edges of the modal', async () => {
    const { user } = render(
      <Modal
        title="TITLE"
        onDismiss={() => {}}
      >
        <fieldset disabled>
          <button type="button">IN_DISABLED_FIELDSET</button>
        </fieldset>
        <button type="button">FIRST</button>
        <button type="button">LAST</button>
        <input
          type="hidden"
          value="token"
        />
        <button
          type="button"
          hidden
        >
          HIDDEN
        </button>
        <a
          href="#skip"
          tabIndex={-1}
        >
          NOT_TABBABLE
        </a>
      </Modal>,
    );

    const first = screen.getByRole('button', { name: 'FIRST' });
    const last = screen.getByRole('button', { name: 'LAST' });

    last.focus();
    await user.tab();

    expect(first).toHaveFocus();

    await user.tab({ shift: true });

    expect(last).toHaveFocus();
  });

  test('Tab keeps focus on the dialog when it has nothing focusable', async () => {
    const { user } = render(
      <>
        <button type="button">BEHIND</button>
        <Modal
          title="TITLE"
          onDismiss={() => {}}
        >
          Only text
        </Modal>
      </>,
    );

    await user.tab();

    expect(screen.getByRole('dialog')).toHaveFocus();
  });
});
