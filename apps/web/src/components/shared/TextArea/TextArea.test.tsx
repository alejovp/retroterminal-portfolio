import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { TextArea } from './TextArea';

describe('TextArea', () => {
  test('links the label to the textarea and keeps layout classes', async () => {
    const { user } = render(
      <TextArea
        id="about-bio"
        label="BIO_DATA"
        hint="Separate paragraphs with double newlines"
        className="h-64"
      />,
    );

    const textArea = screen.getByLabelText(/BIO_DATA/);

    expect(textArea.tagName).toBe('TEXTAREA');
    expect(textArea.className).toContain('h-64');

    await user.type(textArea, 'Hello');

    expect(textArea).toHaveValue('Hello');
  });
});
