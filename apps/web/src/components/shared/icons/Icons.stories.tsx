import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { BulbIcon } from './BulbIcon';
import { ChatIcon } from './ChatIcon';
import { CodeIcon } from './CodeIcon';
import { CollapseIcon } from './CollapseIcon';
import { ExpandIcon } from './ExpandIcon';
import { FolderIcon } from './FolderIcon';
import type { IconSize } from './PixelIcon';

type IconColor = 'amber' | 'cyan' | 'danger';

interface IconStoryArgs {
  size: IconSize;
  color: IconColor;
}

const colorClassNames: Record<IconColor, string> = {
  amber: 'text-[#ffb000]',
  cyan: 'text-cyan-400',
  danger: 'text-red-500',
};

const icons = [
  { name: 'FolderIcon', Icon: FolderIcon },
  { name: 'ChatIcon', Icon: ChatIcon },
  { name: 'CodeIcon', Icon: CodeIcon },
  { name: 'BulbIcon', Icon: BulbIcon },
  { name: 'ExpandIcon', Icon: ExpandIcon },
  { name: 'CollapseIcon', Icon: CollapseIcon },
];

const meta = {
  title: 'Shared/Icons',
  args: {
    size: 'lg',
    color: 'amber',
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl'] },
    color: { control: 'inline-radio', options: ['amber', 'cyan', 'danger'] },
  },
} satisfies Meta<IconStoryArgs>;

export default meta;

type Story = StoryObj<IconStoryArgs>;

export const AllIcons: Story = {
  render: (args) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4">
      {icons.map(({ name, Icon }) => (
        <figure
          key={name}
          className="flex flex-col items-center gap-3 border border-[#ffb000]/30 bg-[#1a1815] p-4"
        >
          <span className={colorClassNames[args.color]}>
            <Icon size={args.size} />
          </span>
          <figcaption className="font-mono text-xs text-[#ffb000]/70">{name}</figcaption>
        </figure>
      ))}
    </div>
  ),
};
