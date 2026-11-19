import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusSeparator } from './StatusSeparator';

const meta = {
  title: 'Shared/StatusSeparator',
  component: StatusSeparator,
} satisfies Meta<typeof StatusSeparator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
