import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { openModal } from '@/components/shared/Modal/open-modal';
import { ConfirmModal } from './ConfirmModal';

const meta = {
  title: 'Shared/ConfirmModal',
  component: ConfirmModal,
  args: {
    title: 'CONFIRM_DELETION',
    message: 'ERASE "Retro Terminal Portfolio" FROM THE ARCHIVE?',
    confirmLabel: 'DELETE',
    cancelLabel: 'CANCEL',
    color: 'danger',
    onResolve: () => {},
    onReject: () => {},
  },
  argTypes: {
    color: { control: 'inline-radio', options: ['amber', 'danger'] },
  },
} satisfies Meta<typeof ConfirmModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const PromiseDemo: React.FC = () => {
  const [lastAnswer, setLastAnswer] = useState('NONE');

  const askToDelete = async () => {
    const confirmed = await openModal(ConfirmModal, {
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

export const WithOpenModal: Story = {
  render: () => <PromiseDemo />,
};
