import type { Meta, StoryObj } from '@storybook/react-vite';
import { TerminalWindow, type TerminalWindowPanel } from './TerminalWindow';

const renderSampleRows = (rows: string[][]) => (
  <ul className="font-prime">
    {rows.map(([label, value]) => (
      <li key={label}>
        {label}: {value}
      </li>
    ))}
  </ul>
);

const chatPanel: TerminalWindowPanel = {
  id: 'chat',
  title: 'chat',
  tab: 'chat',
  content: renderSampleRows([
    ['questions', '1.2K'],
    ['average thinking', '2.4 s'],
  ]),
};

const buildPanel: TerminalWindowPanel = {
  id: 'build',
  title: 'code·build',
  tab: 'code·build',
  content: renderSampleRows([
    ['commits', '214'],
    ['tests', '480'],
  ]),
};

const meta = {
  title: 'Shared/TerminalWindow',
  component: TerminalWindow,
  args: {
    panels: [chatPanel, buildPanel],
    statusRight: 'LIVE',
    className: 'max-w-3xl',
  },
  argTypes: {
    mode: { control: 'inline-radio', options: ['click', 'scroll'] },
  },
} satisfies Meta<typeof TerminalWindow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ClickMode: Story = {};

export const ScrollModeIndicator: Story = {
  args: { mode: 'scroll', activeIndex: 1 },
};

export const SinglePanel: Story = {
  args: { panels: [chatPanel] },
};
