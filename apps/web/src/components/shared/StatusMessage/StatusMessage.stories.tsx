import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/shared/Button/Button';
import { StatusMessage } from './StatusMessage';

const meta = {
  title: 'Shared/StatusMessage',
  component: StatusMessage,
  args: {
    children: 'NO_RECORDS_FOUND.',
    pulse: false,
  },
} satisfies Meta<typeof StatusMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Pulsing: Story = {
  args: { pulse: true, children: '> WAKING UP ARCHIVE SERVICE...' },
};

export const WithAction: Story = {
  args: {
    children: 'ERR: ARCHIVE_OFFLINE.',
    action: <Button variant="outlined">{'>'} RETRY</Button>,
  },
};
