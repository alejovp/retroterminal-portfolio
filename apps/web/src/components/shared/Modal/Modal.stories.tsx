import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { ConfirmModal } from '@/components/shared/ConfirmModal/ConfirmModal';
import { Modal } from './Modal';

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

const PickerWithConfirmDemo: React.FC = () => {
  const [isPicking, setIsPicking] = useState(false);
  const [isConfirmingLarge, setIsConfirmingLarge] = useState(false);
  const [picked, setPicked] = useState('NONE');

  const pick = (size: string) => {
    setIsConfirmingLarge(false);
    setIsPicking(false);
    setPicked(size);
  };

  return (
    <div className="grid gap-4 justify-items-start">
      <Button onClick={() => setIsPicking(true)}>OPEN_PICKER</Button>
      <p className="font-terminal text-xl">PICKED: {picked}</p>
      {isPicking && (
        <Modal
          title="SELECT_SIZE"
          onDismiss={() => setIsPicking(false)}
        >
          <div className="flex gap-3">
            <Button onClick={() => pick('SMALL')}>SMALL</Button>
            <Button onClick={() => setIsConfirmingLarge(true)}>LARGE</Button>
          </div>
          {isConfirmingLarge && (
            <ConfirmModal
              title="ARE_YOU_SURE"
              message="LARGE uses more memory."
              onConfirm={() => pick('LARGE')}
              onCancel={() => setIsConfirmingLarge(false)}
            />
          )}
        </Modal>
      )}
    </div>
  );
};

export const PickerWithNestedConfirm: Story = {
  render: () => <PickerWithConfirmDemo />,
};
