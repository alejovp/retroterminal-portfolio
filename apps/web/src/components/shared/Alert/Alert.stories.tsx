import type { Meta, StoryObj } from '@storybook/react-vite';
import { Alert } from './Alert';

const meta = {
  title: 'Shared/Alert',
  component: Alert,
  args: {
    tone: 'error',
    children: 'ERR: UNAUTHORIZED. PLEASE LOG IN AGAIN.',
  },
  argTypes: {
    tone: { control: 'inline-radio', options: ['error', 'success'] },
  },
} satisfies Meta<typeof Alert>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ErrorTone: Story = {};

export const SuccessTone: Story = {
  args: { tone: 'success', children: '> PROJECT_WRITTEN_TO_DISK' },
};
