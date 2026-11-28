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

  test('shows chat, projects and the readme in that order', async () => {
    const { container } = render(<MaskRevealSection />, { route: '/' });

    await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' });

    const titles = Array.from(container.querySelectorAll('.reveal-content h3')).map(
      (title) => title.textContent,
    );

    expect(titles).toEqual(['01ASK_THE_AI', '02BROWSE_PROJECTS', '03READ_ME']);
    expect(screen.getByRole('link', { name: 'START_CHAT' })).toHaveAttribute('href', '/chat');
    expect(screen.getByRole('link', { name: 'OPEN_PROJECTS' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(screen.getByRole('link', { name: 'OPEN_README' })).toHaveAttribute('href', '/about');
  });
});
