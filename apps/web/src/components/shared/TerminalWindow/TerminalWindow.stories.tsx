import type { Meta, StoryObj } from '@storybook/react-vite';
import { TerminalWindow, type TerminalWindowCard } from './TerminalWindow';

const renderSampleRows = (rows: string[][]) => (
  <ul className="font-prime">
    {rows.map(([label, value]) => (
      <li key={label}>
        {label}: {value}
      </li>
    ))}
  </ul>
);

const chatCard: TerminalWindowCard = {
  id: 'chat',
  title: 'chat',
  tab: 'chat',
  content: renderSampleRows([
    ['questions', '1.2K'],
    ['average thinking', '2.4 s'],
  ]),
};

const buildCard: TerminalWindowCard = {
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
    cards: [chatCard, buildCard],
    activeIndex: 0,
    statusRight: 'LIVE',
    className: 'max-w-3xl',
  },
} satisfies Meta<typeof TerminalWindow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SecondTabActive: Story = {
  args: { activeIndex: 1 },
};

export const SingleCard: Story = {
  args: { cards: [chatCard] },
};
