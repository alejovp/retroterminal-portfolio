import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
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
