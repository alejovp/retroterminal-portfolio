import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProjectCard } from './ProjectCard';

const meta = {
  title: 'Content/ProjectCard',
  component: ProjectCard,
  args: {
    project: {
      id: '3f2a9c1e-7b4d-4e2a-9c1e-7b4d4e2a9c1e',
      title: 'Retro Terminal Portfolio',
      description:
        'A CRT-styled portfolio with a canvas-drawn grid background and a terminal chatbot.',
      tags: ['React', 'Canvas', 'Bun'],
      link: 'https://example.com/source',
      siteLink: 'https://example.com',
      year: '2026',
      sortOrder: 0,
    },
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProjectCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithLinks: Story = {};

export const SourceOnly: Story = {
  args: {
    project: { ...meta.args.project, siteLink: null },
  },
};

export const WithoutLinks: Story = {
  args: {
    project: { ...meta.args.project, link: null, siteLink: null },
  },
};
