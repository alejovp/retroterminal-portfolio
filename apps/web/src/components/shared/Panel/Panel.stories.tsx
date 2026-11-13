import type { Meta, StoryObj } from '@storybook/react-vite';
import { Panel } from './Panel';

const meta = {
  title: 'Shared/Panel',
  component: Panel,
  args: {
    title: '> ABOUT_ME',
    color: 'amber',
    border: 'single',
    className: 'max-w-2xl',
    children: 'Senior frontend engineer building retro interfaces with modern tools.',
  },
  argTypes: {
    color: { control: 'inline-radio', options: ['amber', 'danger'] },
    border: { control: 'inline-radio', options: ['single', 'double'] },
  },
} satisfies Meta<typeof Panel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const DoubleBorder: Story = {
  args: { border: 'double', title: undefined },
};

export const Danger: Story = {
  args: { color: 'danger', title: 'RESTRICTED_AREA' },
};
