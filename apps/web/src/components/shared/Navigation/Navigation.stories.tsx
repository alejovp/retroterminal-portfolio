import type { Meta, StoryObj } from '@storybook/react-vite';
import { withRouter } from '../../../../.storybook/with-router';
import { Navigation } from './Navigation';

const meta = {
  title: 'Shared/Navigation',
  component: Navigation,
  decorators: [withRouter],
} satisfies Meta<typeof Navigation>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
