import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { HeroSection } from './HeroSection';

describe('HeroSection', () => {
  test('keeps HELLO_WORLD as the heading name', () => {
    render(<HeroSection />);

    expect(screen.getByRole('heading', { level: 1, name: 'HELLO_WORLD' })).toBeInTheDocument();
  });

  test('draws the title as six hidden bands', () => {
    const { container } = render(<HeroSection />);
    const bands = Array.from(container.querySelectorAll('.hero-band'));

    expect(bands.length).toBe(6);

    for (const band of bands) {
      expect(band).toHaveAttribute('aria-hidden', 'true');
      expect(band).toHaveTextContent('HELLO_WORLD');
    }
  });

  test('keeps a hidden sizing copy', () => {
    const { container } = render(<HeroSection />);
    const sizer = container.querySelector('.hero-title-sizer');

    expect(sizer).toHaveAttribute('aria-hidden', 'true');
    expect(sizer).toHaveTextContent('HELLO_WORLD');
  });
});
