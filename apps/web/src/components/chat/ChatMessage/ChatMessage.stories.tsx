import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatMessage } from './ChatMessage';

const meta = {
  title: 'Chat/ChatMessage',
  component: ChatMessage,
  args: {
    message: {
      role: 'user',
      text: 'What projects have you built with Three.js?',
      timestamp: new Date('2026-11-13T10:30:00'),
    },
  },
} satisfies Meta<typeof ChatMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const User: Story = {};

export const Assistant: Story = {
  args: {
    message: {
      role: 'model',
      text: 'The portfolio itself uses a curved Three.js grid behind the CRT screen.',
      timestamp: new Date('2026-11-13T10:30:05'),
    },
  },
};
