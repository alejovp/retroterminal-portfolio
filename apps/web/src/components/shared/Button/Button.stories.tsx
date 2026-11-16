import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { withRouter } from '../../../../.storybook/with-router';
import { ChatIcon } from '../icons/ChatIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { FolderIcon } from '../icons/FolderIcon';
import { Button } from './Button';

const meta = {
  title: 'Shared/Button',
  component: Button,
  args: {
    children: 'EXECUTE',
    variant: 'contained',
    color: 'amber',
    size: 'md',
    fullWidth: false,
    disabled: false,
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['contained', 'outlined'] },
    color: { control: 'inline-radio', options: ['amber', 'danger', 'cyan'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Contained: Story = {};

export const Outlined: Story = {
  args: { variant: 'outlined' },
};

export const Danger: Story = {
  args: { color: 'danger', children: 'AUTHENTICATE' },
};

export const Cyan: Story = {
  args: { color: 'cyan', variant: 'outlined', size: 'sm', children: '[EDIT]' },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const WithIcons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      <Button
        size="lg"
        icon={<FolderIcon />}
      >
        VIEW_PROJECTS
      </Button>
      <Button
        size="lg"
        variant="outlined"
        icon={<ChatIcon />}
      >
        TALK_TO_AI
      </Button>
      <Button
        size="lg"
        variant="outlined"
        icon={<CodeIcon />}
      >
        SOURCE
      </Button>
      <Button
        size="sm"
        icon={<FolderIcon />}
      >
        SMALL
      </Button>
    </div>
  ),
};

export const AllVariants: Story = {
  render: () => (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Button>CONTAINED</Button>
        <Button variant="outlined">OUTLINED</Button>
        <Button color="danger">CONTAINED</Button>
        <Button
          variant="outlined"
          color="danger"
        >
          OUTLINED
        </Button>
        <Button color="cyan">CONTAINED</Button>
        <Button
          variant="outlined"
          color="cyan"
        >
          OUTLINED
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="sm">SMALL</Button>
        <Button size="md">MEDIUM</Button>
        <Button size="lg">LARGE</Button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button disabled>DISABLED</Button>
        <Button
          variant="outlined"
          disabled
        >
          DISABLED
        </Button>
      </div>
    </div>
  ),
};

export const RouteLink: Story = {
  decorators: [withRouter],
  render: () => (
    <Button
      to="/projects"
      size="lg"
    >
      VIEW_PROJECTS
    </Button>
  ),
};

export const ExternalLink: Story = {
  render: () => (
    <Button
      href="https://example.com"
      variant="outlined"
    >
      {'>'} ACCESS_SOURCE
    </Button>
  ),
};

export const DisabledLink: Story = {
  render: () => (
    <Button
      href="https://example.com"
      variant="outlined"
      disabled
    >
      {'>'} ACCESS_SOURCE
    </Button>
  ),
};
