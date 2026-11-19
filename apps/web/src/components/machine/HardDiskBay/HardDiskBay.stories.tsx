import type { Meta, StoryObj } from '@storybook/react-vite';
import '@/components/machine/PcChassis/pc-chassis.css';
import { HardDiskBay } from './HardDiskBay';

const meta = {
  title: 'Machine/HardDiskBay',
  component: HardDiskBay,
  args: { busy: false },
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
} satisfies Meta<typeof HardDiskBay>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Idle: Story = {};

export const Busy: Story = {
  args: { busy: true },
};
