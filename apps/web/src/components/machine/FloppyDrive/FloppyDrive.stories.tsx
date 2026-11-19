import type { Meta, StoryObj } from '@storybook/react-vite';
import '@/components/machine/PcChassis/pc-chassis.css';
import { FloppyDrive } from './FloppyDrive';

const meta = {
  title: 'Machine/FloppyDrive',
  component: FloppyDrive,
  args: {
    drive: 'a',
    diskState: 'in',
    busy: false,
    label: 'Eject portfolio disk',
    clickable: true,
    onClick: () => {},
  },
  decorators: [
    (Story) => (
      <div
        className="pc-chassis w-[440px] p-6 bg-[#050505]"
        data-always-visible
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FloppyDrive>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DiskIn: Story = {};

export const DiskOut: Story = {
  args: { diskState: 'out', label: 'Insert portfolio disk' },
};

export const Reading: Story = {
  args: { busy: true },
};

export const EmptyDecorative: Story = {
  args: { drive: 'b', diskState: 'empty', label: undefined, onClick: undefined },
};
