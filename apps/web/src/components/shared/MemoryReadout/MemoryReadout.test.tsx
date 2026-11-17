import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { MemoryReadout } from './MemoryReadout';

describe('MemoryReadout', () => {
  test('shows the loaded size as a memory reading', async () => {
    render(<MemoryReadout />);

    expect(await screen.findByText(/^MEM: (--KB|\d+KB|\d+\.\dMB)$/)).toBeInTheDocument();
  });
});
