import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TabPanel, type TabPanelItem } from './TabPanel';

const renderSampleRows = (rows: string[][]) => (
  <ul className="font-prime">
    {rows.map(([label, value]) => (
      <li key={label}>
        {label}: {value}
      </li>
    ))}
  </ul>
);

const chatPanel: TabPanelItem = {
  id: 'chat',
  title: 'chat',
  tab: 'chat',
  content: renderSampleRows([
    ['questions', '1.2K'],
    ['average thinking', '2.4 s'],
  ]),
};

const buildPanel: TabPanelItem = {
  id: 'build',
  title: 'code·build',
  tab: 'code·build',
  content: renderSampleRows([
    ['commits', '214'],
    ['tests', '480'],
  ]),
};

const meta = {
  title: 'Shared/TabPanel',
  component: TabPanel,
  args: {
    panels: [chatPanel, buildPanel],
    statusRight: 'LIVE',
    className: 'max-w-3xl',
  },
  argTypes: {
    navigation: { control: 'inline-radio', options: ['tabs', 'scroll'] },
  },
} satisfies Meta<typeof TabPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const TabNavigation: Story = {};

export const ScrollNavigation: Story = {
  args: { navigation: 'scroll' },
  render: function ScrollNavigationStory(args) {
    const [activeIndex, setActiveIndex] = useState(0);

    return (
      <TabPanel
        {...args}
        activeIndex={activeIndex}
        onSelect={setActiveIndex}
      />
    );
  },
};

export const SinglePanel: Story = {
  args: { panels: [chatPanel] },
};
