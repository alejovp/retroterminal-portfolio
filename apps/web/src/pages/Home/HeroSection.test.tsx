import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { HeroSection } from './HeroSection';

describe('HeroSection', () => {
  test('keeps HELLO_WORLD as the heading name', () => {
    render(<HeroSection />);

    expect(screen.getByRole('heading', { level: 1, name: 'HELLO_WORLD' })).toBeInTheDocument();
  });

  test('wraps the whole hero in one frame for the glitch and wipe', () => {
    const { container } = render(<HeroSection />);
    const frame = container.querySelector('.hero-content');

    expect(frame).toContainElement(screen.getByRole('heading', { level: 1 }));
    expect(frame).toContainElement(
      screen.getByText('My portfolio, built as a working retro computer.'),
    );
    expect(frame).toContainElement(screen.getByText('SCROLL ↓'));
  });

  test('draws a hidden scan line', () => {
    const { container } = render(<HeroSection />);

    expect(container.querySelector('.hero-scan-line')).toHaveAttribute('aria-hidden', 'true');
  });

  test('renders the title as plain text', () => {
    const { container } = render(<HeroSection />);

    expect(container.querySelectorAll('.hero-band').length).toBe(0);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('HELLO_WORLD');
  });

  test('pulses the bold scroll hint only when motion is allowed', () => {
    render(<HeroSection />);

    const hint = screen.getByText('SCROLL ↓');

    expect(hint).toHaveClass('font-bold');
    expect(hint).toHaveClass('motion-safe:animate-pulse');
  });
});
