import { render, screen } from '@tests/test-utils';
import { describe, expect, mock, test } from 'bun:test';
import { Button } from './Button';

describe('Button', () => {
  test('renders a button of type button that calls onClick', async () => {
    const onClick = mock(() => {});
    const { user } = render(<Button onClick={onClick}>SAVE</Button>);

    const button = screen.getByRole('button', { name: 'SAVE' });

    expect(button).toHaveAttribute('type', 'button');

    await user.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('keeps a submit type when given one', () => {
    render(<Button type="submit">SEND</Button>);

    expect(screen.getByRole('button', { name: 'SEND' })).toHaveAttribute('type', 'submit');
  });

  test('a disabled button does not call onClick', async () => {
    const onClick = mock(() => {});
    const { user } = render(
      <Button
        disabled
        onClick={onClick}
      >
        SAVE
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'SAVE' });

    expect(button).toBeDisabled();

    await user.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  test('applies the variant, colour and size classes', () => {
    render(
      <Button
        variant="outlined"
        color="danger"
        size="lg"
      >
        DELETE
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'DELETE' });

    expect(button.className).toContain('border-red-500');
    expect(button.className).toContain('bg-transparent');
    expect(button.className).toContain('text-xl');
  });

  test('with to it renders a router link', async () => {
    render(<Button to="/projects">VIEW_PROJECTS</Button>, { route: '/' });

    const link = await screen.findByRole('link', { name: 'VIEW_PROJECTS' });

    expect(link).toHaveAttribute('href', '/projects');
  });

  test('with href it renders an anchor', () => {
    render(<Button href="https://example.com">SOURCE</Button>);

    expect(screen.getByRole('link', { name: 'SOURCE' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
  });

  test('a disabled link renders a non-interactive element', () => {
    render(
      <Button
        href="https://example.com"
        disabled
      >
        SOURCE
      </Button>,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('SOURCE')).toHaveAttribute('aria-disabled', 'true');
  });
});
