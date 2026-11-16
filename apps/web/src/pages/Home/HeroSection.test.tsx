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

  test('draws a hidden scan line on a track that spans the whole frame', () => {
    const { container } = render(<HeroSection />);
    const track = container.querySelector('.hero-scan-track');

    expect(track).toHaveAttribute('aria-hidden', 'true');
    expect(track?.parentElement).toHaveClass('hero-frame');
    expect(track?.querySelector('.hero-scan-line')).not.toBeNull();
  });

  test('renders the title as plain text', () => {
    render(<HeroSection />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('HELLO_WORLD');
  });

  test('pulses the bold scroll hint only when motion is allowed', () => {
    render(<HeroSection />);

    const hint = screen.getByText('SCROLL ↓');

    expect(hint).toHaveClass('font-bold');
    expect(hint).toHaveClass('motion-safe:animate-pulse');
  });

  test('keeps the scroll hint last, under the tagline', () => {
    const { container } = render(<HeroSection />);
    const items = Array.from(container.querySelectorAll('.hero-content > *'));
    const tagline = screen.getByText('My portfolio, built as a working retro computer.');

    expect(items.at(-1)).toBe(screen.getByText('SCROLL ↓'));
    expect(items.indexOf(tagline)).toBe(items.length - 2);
    expect(screen.queryByRole('button', { name: 'Scroll animations' })).toBeNull();
  });
});
