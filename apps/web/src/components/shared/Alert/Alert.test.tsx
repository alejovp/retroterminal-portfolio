import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { Alert } from './Alert';

describe('Alert', () => {
  test('an error is announced as an alert', () => {
    render(<Alert tone="error">ERR: UNAUTHORIZED</Alert>);

    expect(screen.getByRole('alert')).toHaveTextContent('ERR: UNAUTHORIZED');
  });

  test('a success is announced as a status', () => {
    render(<Alert tone="success">PROJECT_WRITTEN_TO_DISK</Alert>);

    expect(screen.getByRole('status')).toHaveTextContent('PROJECT_WRITTEN_TO_DISK');
  });
});
