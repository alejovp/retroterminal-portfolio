import React from 'react';
import type { Preview } from '@storybook/react-vite';
import '../src/index.css';

const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    controls: {
      expanded: true,
    },
  },
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-[#1a1815] text-[#ffb000] font-prime p-6">
        <Story />
      </div>
    ),
  ],
};

export default preview;
