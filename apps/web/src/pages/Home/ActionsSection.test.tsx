import { render, screen } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { ActionsSection } from './ActionsSection';

describe('ActionsSection', () => {
  test('has a heading for what visitors can do', async () => {
    render(<ActionsSection />, { route: '/' });

    expect(
      await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' }),
    ).toBeInTheDocument();
  });

  test('lists the four actions in order', async () => {
    const { container } = render(<ActionsSection />, { route: '/' });

    await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' });

    const titles = Array.from(container.querySelectorAll('.action-card h3')).map(
      (title) => title.textContent,
    );

    expect(titles).toEqual(['BROWSE_PROJECTS', 'READ_ME', 'ASK_THE_AI', 'POWER_CYCLE']);
  });

  test('links the first three actions to their pages', async () => {
    render(<ActionsSection />, { route: '/' });

    expect(await screen.findByRole('link', { name: 'OPEN_PROJECTS' })).toHaveAttribute(
      'href',
      '/projects',
    );
    expect(screen.getByRole('link', { name: 'OPEN_README' })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: 'START_CHAT' })).toHaveAttribute('href', '/chat');
  });

  test('points to the PWR button for the easter egg', async () => {
    render(<ActionsSection />, { route: '/' });

    expect(await screen.findByText('> PRESS PWR ON THE MONITOR ↘')).toBeInTheDocument();
  });

  test('numbers each card for the stacking styles', async () => {
    const { container } = render(<ActionsSection />, { route: '/' });

    await screen.findByRole('heading', { level: 2, name: 'WHAT_YOU_CAN_DO' });

    const indexes = Array.from(container.querySelectorAll('.action-card')).map((card) =>
      card.getAttribute('data-card-index'),
    );

    expect(indexes).toEqual(['0', '1', '2', '3']);
  });
});
