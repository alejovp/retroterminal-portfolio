import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatMessage } from './ChatMessage';

const meta = {
  title: 'Chat/ChatMessage',
  component: ChatMessage,
  args: {
    align: 'right',
    color: 'amber',
    sender: 'USER',
    timestamp: new Date('2026-11-13T10:30:00'),
    message: 'What projects have you built with Three.js?',
  },
  argTypes: {
    align: { control: 'inline-radio', options: ['left', 'right'] },
    color: { control: 'inline-radio', options: ['amber', 'green'] },
    timestamp: { control: 'date' },
  },
} satisfies Meta<typeof ChatMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const User: Story = {};

export const Assistant: Story = {
  args: {
    align: 'left',
    color: 'green',
    sender: 'SYS_99',
    timestamp: new Date('2026-11-13T10:30:05'),
    message: 'The portfolio itself uses a curved Three.js grid behind the CRT screen.',
  },
};
