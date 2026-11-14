import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { ConfirmModal } from '@/components/shared/ConfirmModal/ConfirmModal';
import { Modal } from './Modal';
import { openModal, type ModalControlProps } from './open-modal';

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

interface SizePickerProps extends ModalControlProps<string> {
  title: string;
}

const SizePicker: React.FC<SizePickerProps> = ({ title, onResolve }) => {
  const pickLarge = async () => {
    const confirmed = await openModal(ConfirmModal, {
      title: 'ARE_YOU_SURE',
      message: 'LARGE uses more memory.',
    });

    if (confirmed) {
      onResolve('LARGE');
    }
  };

  return (
    <Modal
      title={title}
      onDismiss={() => onResolve('DISMISSED')}
    >
      <div className="flex gap-3">
        <Button onClick={() => onResolve('SMALL')}>SMALL</Button>
        <Button onClick={pickLarge}>LARGE</Button>
      </div>
    </Modal>
  );
};

const PickerDemo: React.FC = () => {
  const [picked, setPicked] = useState('NONE');

  const pickSize = async () => {
    const size = await openModal(SizePicker, { title: 'SELECT_SIZE' });

    if (size === undefined) {
      return;
    }

    setPicked(size);
  };

  return (
    <div className="grid gap-4 justify-items-start">
      <Button onClick={pickSize}>OPEN_PICKER</Button>
      <p className="font-terminal text-xl">PICKED: {picked}</p>
    </div>
  );
};

export const OpenModalWithNestedConfirm: Story = {
  render: () => <PickerDemo />,
};
