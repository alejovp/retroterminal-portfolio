import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatInput } from './ChatInput';

const meta = {
  title: 'Chat/ChatInput',
  component: ChatInput,
  args: {
    busy: false,
    onSend: () => {},
    onStop: () => {},
  },
} satisfies Meta<typeof ChatInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Busy: Story = {
  args: {
    busy: true,
  },
};
