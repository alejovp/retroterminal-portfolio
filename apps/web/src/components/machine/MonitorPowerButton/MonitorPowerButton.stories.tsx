import type { Meta, StoryObj } from '@storybook/react-vite';
import '@/components/machine/Chassis/chassis-shell.css';
import { MonitorPowerButton } from './MonitorPowerButton';

const meta = {
  title: 'Machine/MonitorPowerButton',
  component: MonitorPowerButton,
  args: { power: 'on', onPress: () => {} },
  decorators: [
    (Story) => (
      <div className="chassis-shell inline-flex p-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MonitorPowerButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const On: Story = {};

export const Off: Story = {
  args: { power: 'off' },
};
