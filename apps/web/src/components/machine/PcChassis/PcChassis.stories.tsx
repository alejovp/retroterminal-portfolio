import type { Meta, StoryObj } from '@storybook/react-vite';
import { createDriveActivity } from '@/components/machine/Chassis/drive-activity';
import { PcChassis } from './PcChassis';

const meta = {
  title: 'Machine/PcChassis',
  component: PcChassis,
  args: {
    diskInserted: true,
    driveActivity: createDriveActivity(500),
    hardDiskBusy: false,
    driveClickable: true,
    computer: 'on',
    resetEnabled: true,
    alwaysVisible: true,
    onDriveClick: () => {},
    onComputerPowerPress: () => {},
    onResetPress: () => {},
  },
  decorators: [
    (Story) => (
      <div className="flex h-[900px] w-[500px] bg-[#050505]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PcChassis>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DiskIn: Story = {};

export const DiskOut: Story = {
  args: { diskInserted: false },
};

export const Booting: Story = {
  args: { hardDiskBusy: true, driveClickable: false, resetEnabled: false },
};

export const ComputerOff: Story = {
  args: { computer: 'off', resetEnabled: false },
};
