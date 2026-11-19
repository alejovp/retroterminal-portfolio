import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DosPrompt } from './DosPrompt';

const meta = {
  title: 'Shared/DosPrompt',
  component: DosPrompt,
  args: {
    diskInserted: false,
    focusSignal: 0,
    onDriveRead: () => {},
    onBoot: () => {},
  },
  decorators: [
    (Story) => (
      <div className="relative h-[480px] w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DosPrompt>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DiskOut: Story = {};

export const DiskIn: Story = {
  args: { diskInserted: true },
};
