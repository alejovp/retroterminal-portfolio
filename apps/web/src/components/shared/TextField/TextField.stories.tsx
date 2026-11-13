import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextField } from './TextField';

const meta = {
  title: 'Shared/TextField',
  component: TextField,
  args: {
    id: 'story-field',
    label: 'TITLE',
    placeholder: 'ENTER VALUE...',
    color: 'amber',
  },
  argTypes: {
    color: { control: 'inline-radio', options: ['amber', 'danger'] },
  },
} satisfies Meta<typeof TextField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { label: 'TAGS', hint: 'Comma Separated' },
};

export const Password: Story = {
  args: {
    label: 'SECURITY_KEY',
    hint: 'PASSWORD',
    type: 'password',
    color: 'danger',
    placeholder: undefined,
  },
};
