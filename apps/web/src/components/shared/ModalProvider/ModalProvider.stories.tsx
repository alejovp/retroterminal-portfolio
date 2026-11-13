import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { ModalProvider, useModal } from './ModalProvider';

const ConfirmDemo: React.FC = () => {
  const { confirm } = useModal();
  const [lastAnswer, setLastAnswer] = useState('NONE');

  const askToDelete = async () => {
    const confirmed = await confirm({
      title: 'CONFIRM_DELETION',
      message: 'ERASE "Retro Terminal Portfolio" FROM THE ARCHIVE?',
      confirmLabel: 'DELETE',
      color: 'danger',
    });

    setLastAnswer(confirmed ? 'CONFIRMED' : 'CANCELLED');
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
  const { openModal } = useModal();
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

const meta = {
  title: 'Shared/ModalProvider',
  component: ModalProvider,
  args: {
    children: null,
  },
  decorators: [
    (Story) => (
      <ModalProvider>
        <Story />
      </ModalProvider>
    ),
  ],
} satisfies Meta<typeof ModalProvider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Confirm: Story = {
  render: () => <ConfirmDemo />,
};

export const CustomModal: Story = {
  render: () => <PickerDemo />,
};
