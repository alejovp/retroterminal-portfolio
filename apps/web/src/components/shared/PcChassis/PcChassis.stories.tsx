import type { Meta, StoryObj } from '@storybook/react-vite';
import { PcChassis } from './PcChassis';

const meta = {
  title: 'Shared/PcChassis',
  component: PcChassis,
  args: {
    diskInserted: true,
    driveBusy: false,
    hardDiskBusy: false,
    driveClickable: true,
    alwaysVisible: true,
    onDriveClick: () => {},
  },
  decorators: [
    (Story) => (
      <div className="flex h-[900px] w-[400px] bg-[#050505]">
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

export const DriveBusy: Story = {
  args: { driveBusy: true },
};

export const Booting: Story = {
  args: { hardDiskBusy: true, driveClickable: false },
};
