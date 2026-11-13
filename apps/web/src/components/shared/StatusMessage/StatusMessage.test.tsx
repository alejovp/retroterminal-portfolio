import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { StatusMessage } from './StatusMessage';

describe('StatusMessage', () => {
  test('shows the message and the action', () => {
    render(
      <StatusMessage action={<button type="button">RETRY</button>}>ERR: OFFLINE.</StatusMessage>,
    );

    expect(screen.getByText('ERR: OFFLINE.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'RETRY' })).toBeInTheDocument();
  });

  test('pulses when asked', () => {
    render(<StatusMessage pulse>WAKING...</StatusMessage>);

    expect(screen.getByText('WAKING...').className).toContain('animate-pulse');
  });
});
