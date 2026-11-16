import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { RotateDeviceNotice } from './RotateDeviceNotice';

describe('RotateDeviceNotice', () => {
  test('asks the visitor to turn the phone upright', async () => {
    const { container } = render(<RotateDeviceNotice />, { route: '/' });

    expect(await screen.findByText('ROTATE_DEVICE')).toBeInTheDocument();
    expect(screen.getByText('This computer only runs in portrait mode.')).toBeInTheDocument();
    expect(container.querySelector('.rotate-device-notice')).not.toBeNull();
  });
});
