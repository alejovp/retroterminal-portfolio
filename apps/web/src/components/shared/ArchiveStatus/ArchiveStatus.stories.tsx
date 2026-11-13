import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArchiveStatus } from './ArchiveStatus';

const meta = {
  title: 'Shared/ArchiveStatus',
  component: ArchiveStatus,
  args: {
    status: 'waking',
    onRetry: () => {},
  },
  argTypes: {
    status: { control: 'inline-radio', options: ['waking', 'offline'] },
  },
} satisfies Meta<typeof ArchiveStatus>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Waking: Story = {};

export const Offline: Story = {
  args: { status: 'offline' },
};
