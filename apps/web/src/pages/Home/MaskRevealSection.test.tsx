import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { MaskRevealSection } from './MaskRevealSection';

describe('MaskRevealSection', () => {
  test('has a heading for what visitors can do', async () => {
    render(<MaskRevealSection />, { route: '/' });

    expect(
      await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' }),
    ).toBeInTheDocument();
  });

  test('draws the EXPLORE mask as decoration only', async () => {
    const { container } = render(<MaskRevealSection />, { route: '/' });

    await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' });

    const mask = container.querySelector('.reveal-mask');

    expect(mask).toHaveAttribute('aria-hidden', 'true');
    expect(mask).toHaveTextContent('EXPLORE');
  });

  test('shows the four actions behind the mask', async () => {
    const { container } = render(<MaskRevealSection />, { route: '/' });

    await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' });

    const titles = Array.from(container.querySelectorAll('.reveal-content h3')).map(
      (title) => title.textContent,
    );

    expect(titles).toEqual(['01BROWSE_PROJECTS', '02READ_ME', '03ASK_THE_AI', '04POWER_CYCLE']);
    expect(screen.getByRole('link', { name: 'OPEN_PROJECTS' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(screen.getByRole('link', { name: 'START_CHAT' })).toHaveAttribute('href', '/chat');
  });
});
