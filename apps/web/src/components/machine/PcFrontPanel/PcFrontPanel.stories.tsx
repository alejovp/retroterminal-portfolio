import type { Meta, StoryObj } from '@storybook/react-vite';
import '@/components/machine/Chassis/chassis-shell.css';
import '@/components/machine/PcChassis/pc-chassis.css';
import { PcFrontPanel } from './PcFrontPanel';

const meta = {
  title: 'Machine/PcFrontPanel',
  component: PcFrontPanel,
  args: {
    computer: 'on',
    resetEnabled: true,
    onPowerPress: () => {},
    onResetPress: () => {},
  },
  decorators: [
    (Story) => (
      <div
        className="pc-chassis chassis-shell w-[440px] p-6"
        data-always-visible
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PcFrontPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ComputerOff: Story = {
  args: { computer: 'off', resetEnabled: false },
};
