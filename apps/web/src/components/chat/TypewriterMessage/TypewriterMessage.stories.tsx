import type { Meta, StoryObj } from '@storybook/react-vite';
import { GREETING } from '@/services/chat-session';
import { TypewriterMessage } from './TypewriterMessage';

const meta = {
  title: 'Chat/TypewriterMessage',
  component: TypewriterMessage,
  args: {
    align: 'left',
    color: 'green',
    sender: 'SYS_99',
    timestamp: new Date('2026-11-13T10:30:05'),
    text: '',
    complete: true,
  },
} satisfies Meta<typeof TypewriterMessage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TypingReply: Story = {
  args: {
    text: 'The portfolio itself draws a curved grid on a canvas behind the CRT screen.The chat you are using talks to a small Bun and Hono API. Ask me about any of the projects.',
    complete: true,
    footerLines: [
      'THOUGHT FOR 38 S · NEMOTRON-3.5-LIGHTNING',
      'TOKENS: 1,834 IN (1,500 CACHED) / 412 OUT (290 REASONING)',
    ],
  },
};

export const Greeting: Story = {
  args: {
    text: GREETING,
    complete: true,
  },
};
