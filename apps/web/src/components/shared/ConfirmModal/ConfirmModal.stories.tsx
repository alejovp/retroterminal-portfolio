import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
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
    onConfirm: () => {},
    onCancel: () => {},
  },
  argTypes: {
    color: { control: 'inline-radio', options: ['amber', 'danger'] },
  },
} satisfies Meta<typeof ConfirmModal>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const OpenFromButtonDemo: React.FC = () => {
  const [isAsking, setIsAsking] = useState(false);
  const [lastAnswer, setLastAnswer] = useState('NONE');

  const answer = (text: string) => {
    setIsAsking(false);
    setLastAnswer(text);
  };

  return (
    <div className="grid gap-4 justify-items-start">
      <Button
        color="danger"
        variant="outlined"
        onClick={() => setIsAsking(true)}
      >
        [DELETE]
      </Button>
      <p className="font-terminal text-xl">LAST_ANSWER: {lastAnswer}</p>
      {isAsking && (
        <ConfirmModal
          title="CONFIRM_DELETION"
          message='ERASE "Retro Terminal Portfolio" FROM THE ARCHIVE?'
          confirmLabel="DELETE"
          color="danger"
          onConfirm={() => answer('CONFIRMED')}
          onCancel={() => answer('CANCELLED')}
        />
      )}
    </div>
  );
};

export const OpenFromButton: Story = {
  render: () => <OpenFromButtonDemo />,
};
