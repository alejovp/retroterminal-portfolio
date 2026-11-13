import type { Meta, StoryObj } from '@storybook/react-vite';
import { withRouter } from '../../../../.storybook/with-router';
import { NotFound } from './NotFound';

const meta = {
  title: 'Shared/NotFound',
  component: NotFound,
  decorators: [withRouter],
} satisfies Meta<typeof NotFound>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
