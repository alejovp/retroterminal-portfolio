import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChassisThemeSwitch } from './ChassisThemeSwitch';

const meta = {
  title: 'Machine/ChassisThemeSwitch',
  component: ChassisThemeSwitch,
  decorators: [
    (Story) => (
      <div className="p-6 bg-[#222]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChassisThemeSwitch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
