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
    onDriveClick: () => {},
  },
  decorators: [
    (Story) => (
      <div className="flex h-[900px] w-[320px] bg-[#050505] [&_.pc-chassis]:flex">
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
