import { fireEvent, render, screen, stubFetch, waitFor } from '@tests/test-utils';
import { beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MonitorChassis } from './MonitorChassis';
import { powerOffMs } from '@/components/shared/Chassis/screen-power';

function stubReducedMotion(reduced: boolean) {
  spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        matches: reduced,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

function renderChassis() {
  const result = render(
    <MonitorChassis>
      <p>Page content</p>
    </MonitorChassis>,
  );
  const content = () => screen.getByText('Page content').closest('[data-screen-content]');
  const picture = () => result.container.querySelector('.screen-picture') as HTMLElement;
  const aperture = () => result.container.querySelector('[data-power]') as HTMLElement;
  const grid = () => result.container.querySelector('canvas[aria-hidden="true"]');

  return { ...result, content, picture, aperture, grid };
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('MonitorChassis', () => {
  test('starts booting with the page hidden', () => {
    stubReducedMotion(false);
    const { content, aperture } = renderChassis();

    expect(aperture()).toHaveAttribute('data-power', 'booting');
    expect(screen.getByRole('status')).toHaveTextContent('Starting up');
    expect(content()).toHaveAttribute('inert');
    expect(content()).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Power off' })).toBeInTheDocument();
  });

  test('shows the page after the boot', async () => {
    stubReducedMotion(false);
    const { user, content, aperture } = renderChassis();

    await user.keyboard('a');

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.queryByRole('status')).toBeNull();
    expect(content()).not.toHaveAttribute('inert');
    expect(content()).not.toHaveAttribute('aria-hidden');
  });

  test('starts on with reduced motion', () => {
    stubReducedMotion(true);
    const { aperture } = renderChassis();

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('powers off and on with the button', async () => {
    stubReducedMotion(false);
    const { user, content, picture, aperture, grid } = renderChassis();

    await user.keyboard('a');
    await waitFor(() => expect(grid()).not.toBeNull());
    await user.click(screen.getByRole('button', { name: 'Power off' }));

    expect(aperture()).toHaveAttribute('data-power', 'powering-off');

    fireEvent.animationEnd(picture(), { animationName: 'screen-power-off' });

    expect(aperture()).toHaveAttribute('data-power', 'off');
    expect(content()).toHaveAttribute('inert');
    expect(content()).toHaveAttribute('aria-hidden', 'true');
    expect(grid()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Power on' }));

    expect(aperture()).toHaveAttribute('data-power', 'powering-on');

    fireEvent.animationEnd(picture(), { animationName: 'screen-power-on' });

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(content()).not.toHaveAttribute('inert');
    await waitFor(() => expect(grid()).not.toBeNull());
  });

  test('ignores animation ends from inside the page', async () => {
    stubReducedMotion(false);
    const { user, aperture } = renderChassis();

    await user.keyboard('a');
    await user.click(screen.getByRole('button', { name: 'Power off' }));

    fireEvent.animationEnd(screen.getByText('Page content'), { animationName: 'screen-power-off' });

    expect(aperture()).toHaveAttribute('data-power', 'powering-off');
  });

  test('recovers when the animation never reports its end', async () => {
    stubReducedMotion(false);
    const { user, aperture } = renderChassis();

    await user.keyboard('a');
    await user.click(screen.getByRole('button', { name: 'Power off' }));

    await waitFor(() => expect(aperture()).toHaveAttribute('data-power', 'off'), {
      timeout: powerOffMs + 1000,
    });
  });

  test('switches instantly with reduced motion', async () => {
    stubReducedMotion(true);
    const { user, aperture } = renderChassis();

    await user.click(screen.getByRole('button', { name: 'Power off' }));

    expect(aperture()).toHaveAttribute('data-power', 'off');
  });

  test('Enter or Space on the PWR button during the boot neither skips it nor powers off', async () => {
    stubReducedMotion(false);
    const { user, aperture } = renderChassis();

    await user.tab();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Power off' }));

    await user.keyboard('{Enter}');

    expect(aperture()).toHaveAttribute('data-power', 'booting');

    await user.keyboard(' ');

    expect(aperture()).toHaveAttribute('data-power', 'booting');
  });

  test('hides the whole picture with opacity while off, so child transitions cannot show through', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');
    const offRule =
      stylesheet.match(/\[data-power="off"\] \.screen-picture \{([^}]*)\}/)?.[1] ?? '';

    expect(offRule).toContain('visibility: hidden;');
    expect(offRule).toContain('opacity: 0;');
  });

  test('sets the screen glass into the bezel with a lit rim and an inner shadow', () => {
    const { container } = renderChassis();
    const stylesheet = readFileSync(join(import.meta.dir, 'monitor-chassis.css'), 'utf8');
    const rimRule = stylesheet.match(/\.screen-glass-rim \{([^}]*)\}/)?.[1] ?? '';

    expect(container.querySelector('.screen-glass-rim')).not.toBeNull();
    expect(rimRule).toContain('pointer-events: none;');
    expect(rimRule).toContain('border-radius: inherit;');
    expect(rimRule).toContain('inset 0 1px 0 rgba(255, 255, 255, 0.16)');
    expect(rimRule).toContain('inset 0 0 28px rgba(0, 0, 0, 0.55)');
  });
});
