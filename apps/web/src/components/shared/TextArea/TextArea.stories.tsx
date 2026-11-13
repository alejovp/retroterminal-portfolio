import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextArea } from './TextArea';

const meta = {
  title: 'Shared/TextArea',
  component: TextArea,
  args: {
    id: 'story-textarea',
    label: 'BIO_DATA',
    hint: 'Separate paragraphs with double newlines',
    className: 'h-48',
    defaultValue: 'First paragraph.\n\nSecond paragraph.',
  },
} satisfies Meta<typeof TextArea>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Danger: Story = {
  args: { color: 'danger' },
};
