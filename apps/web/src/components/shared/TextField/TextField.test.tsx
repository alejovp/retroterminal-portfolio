import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { TextField } from './TextField';

describe('TextField', () => {
  test('links the label to the input and shows the hint', () => {
    render(
      <TextField
        id="project-tags"
        label="TAGS"
        hint="Comma Separated"
        defaultValue="React"
      />,
    );

    expect(screen.getByLabelText('TAGS (Comma Separated)')).toHaveValue('React');
  });

  test('passes input props through and accepts typing', async () => {
    const { user } = render(
      <TextField
        id="admin-password"
        label="SECURITY_KEY"
        type="password"
        color="danger"
      />,
    );

    const input = screen.getByLabelText('SECURITY_KEY');

    expect(input).toHaveAttribute('type', 'password');
    expect(input.className).toContain('border-red-500');

    await user.type(input, 'secret');

    expect(input).toHaveValue('secret');
  });
});
