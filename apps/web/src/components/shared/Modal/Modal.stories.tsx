import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { Modal } from './Modal';
import { confirmModal, openModal } from './open-modal';

const meta = {
  title: 'Shared/Modal',
  component: Modal,
  args: {
    title: 'SYSTEM_NOTICE',
    color: 'amber',
    onDismiss: () => {},
    children: (
      <div className="grid gap-6">
        <p className="font-prime">Any content can go inside the modal.</p>
        <div className="flex justify-end">
          <Button>ACKNOWLEDGE</Button>
        </div>
      </div>
    ),
  },
  argTypes: {
    color: { control: 'inline-radio', options: ['amber', 'danger'] },
  },
} satisfies Meta<typeof Modal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Danger: Story = {
  args: { color: 'danger', title: 'CONFIRM_DELETION' },
};

const ConfirmDemo: React.FC = () => {
  const [lastAnswer, setLastAnswer] = useState('NONE');

  const askToDelete = async () => {
    const confirmed = await confirmModal({
      title: 'CONFIRM_DELETION',
      message: 'ERASE "Retro Terminal Portfolio" FROM THE ARCHIVE?',
      confirmLabel: 'DELETE',
      color: 'danger',
    });

    if (confirmed) {
      setLastAnswer('CONFIRMED');
    } else {
      setLastAnswer('CANCELLED');
    }
  };

  return (
    <div className="grid gap-4 justify-items-start">
      <Button
        color="danger"
        variant="outlined"
        onClick={askToDelete}
      >
        [DELETE]
      </Button>
      <p className="font-terminal text-xl">LAST_ANSWER: {lastAnswer}</p>
    </div>
  );
};

const PickerDemo: React.FC = () => {
  const [picked, setPicked] = useState('NONE');

  const pickSize = async () => {
    const size = await openModal<string>({
      title: 'SELECT_SIZE',
      dismissValue: 'DISMISSED',
      render: (close) => (
        <div className="flex gap-3">
          <Button onClick={() => close('SMALL')}>SMALL</Button>
          <Button onClick={() => close('LARGE')}>LARGE</Button>
        </div>
      ),
    });

    setPicked(size);
  };

  return (
    <div className="grid gap-4 justify-items-start">
      <Button onClick={pickSize}>OPEN_PICKER</Button>
      <p className="font-terminal text-xl">PICKED: {picked}</p>
    </div>
  );
};

export const ConfirmPromise: Story = {
  render: () => <ConfirmDemo />,
};

export const CustomPromise: Story = {
  render: () => <PickerDemo />,
};
