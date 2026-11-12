import { render, screen } from '../../../../tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { ErrorBox } from './ErrorBox';

describe('ErrorBox', () => {
  test('shows the message', () => {
    render(<ErrorBox message="ERR: UNAUTHORIZED" />);

    expect(screen.getByText('ERR: UNAUTHORIZED')).toBeInTheDocument();
  });
});
