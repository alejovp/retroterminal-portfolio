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

  test('shows a pointer cursor only while enabled', () => {
    render(
      <>
        <Button>ENABLED</Button>
        <Button disabled>DISABLED</Button>
      </>,
    );

    expect(screen.getByRole('button', { name: 'ENABLED' }).className).toContain('cursor-pointer');
    expect(screen.getByRole('button', { name: 'DISABLED' }).className).not.toContain(
      'cursor-pointer',
    );
    expect(screen.getByRole('button', { name: 'DISABLED' }).className).toContain(
      'cursor-not-allowed',
    );
  });

  test('supports the cyan colour', () => {
    render(
      <Button
        variant="outlined"
        color="cyan"
      >
        [EDIT]
      </Button>,
    );

    expect(screen.getByRole('button', { name: '[EDIT]' }).className).toContain('text-cyan-400');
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

  test('with openInNewTab the anchor opens a new tab without an opener', () => {
    render(
      <Button
        href="https://example.com"
        openInNewTab
      >
        SOURCE
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'SOURCE' });

    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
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

  describe('icon', () => {
    const icon = <svg data-testid="icon" />;

    function expectIconFirst(element: HTMLElement) {
      const iconWrapper = element.firstElementChild;

      expect(iconWrapper?.tagName).toBe('SPAN');
      expect(iconWrapper).toHaveAttribute('aria-hidden', 'true');
      expect(iconWrapper).toContainElement(screen.getByTestId('icon'));
    }

    test('renders the icon before the label on a button', () => {
      render(<Button icon={icon}>SAVE</Button>);

      expectIconFirst(screen.getByRole('button', { name: 'SAVE' }));
    });

    test('renders the icon before the label on a route link', async () => {
      render(
        <Button
          to="/chat"
          icon={icon}
        >
          TALK
        </Button>,
        { route: '/' },
      );

      expectIconFirst(await screen.findByRole('link', { name: 'TALK' }));
    });

    test('renders the icon before the label on an external link', () => {
      render(
        <Button
          href="https://example.com"
          icon={icon}
        >
          SOURCE
        </Button>,
      );

      expectIconFirst(screen.getByRole('link', { name: 'SOURCE' }));
    });

    test('renders the icon before the label on a disabled link', () => {
      render(
        <Button
          href="https://example.com"
          icon={icon}
          disabled
        >
          SOURCE
        </Button>,
      );

      expectIconFirst(screen.getByText('SOURCE').closest('[aria-disabled]') as HTMLElement);
    });
  });
});
