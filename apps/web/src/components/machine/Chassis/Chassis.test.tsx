import {
  act,
  fireEvent,
  render,
  screen,
  stubFetch,
  stubMediaQueries,
  stubReducedMotion,
  waitFor,
} from '@tests/test-utils';
import { beforeEach, describe, expect, test } from 'bun:test';
import { Chassis } from './Chassis';
import { driveReadMs, pcCaseMediaQuery } from '@/components/machine/Chassis/machine-state';
import { powerOffMs } from '@/components/machine/Chassis/screen-power';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function renderChassis() {
  const result = render(
    <Chassis>
      <p>Page content</p>
    </Chassis>,
  );
  const content = () => screen.getByText('Page content').closest('[data-screen-content]');
  const picture = () => result.container.querySelector('.screen-picture') as HTMLElement;
  const aperture = () => result.container.querySelector('[data-power]') as HTMLElement;
  const grid = () => result.container.querySelector('canvas[aria-hidden="true"]');
  const hardDisk = () => result.container.querySelector('.pc-hard-disk') as HTMLElement;
  const dosInput = () => screen.getByRole('textbox', { name: 'DOS command' });
  const ejectButton = () => screen.getByRole('button', { name: 'Eject portfolio disk' });
  const insertButton = () => screen.getByRole('button', { name: 'Insert portfolio disk' });
  const casePower = () => screen.getByRole('button', { name: 'Computer power' });
  const resetButton = () => screen.getByRole('button', { name: 'Reset' });
  const noSignal = () => screen.queryByText('NO SIGNAL');

  return {
    casePower,
    resetButton,
    noSignal,
    ...result,
    content,
    picture,
    aperture,
    grid,
    hardDisk,
    dosInput,
    ejectButton,
    insertButton,
  };
}

function waitMs(milliseconds: number) {
  return act(async () => {
    await new Promise((resolve) => setTimeout(resolve, milliseconds));
  });
}

beforeEach(() => {
  stubFetch(() => new Promise<Response>(() => {}));
});

describe('Chassis', () => {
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

  test('ejecting shows the DOS screen and keeps the page mounted', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, dosInput, ejectButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());

    expect(dosInput()).toHaveFocus();
    expect(screen.getByText('Page content')).toBeInTheDocument();
    expect(content()).toHaveAttribute('inert');
    expect(content()).toHaveAttribute('aria-hidden', 'true');
  });

  test('brings the portfolio back with A: and PORTFOLIO', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, aperture, dosInput, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.keyboard('A:{Enter}');

    expect(screen.getByRole('log')).toHaveTextContent('Not ready reading drive A');

    await user.keyboard('a');
    await user.click(insertButton());

    expect(dosInput()).toHaveFocus();

    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');

    await waitFor(() => expect(aperture()).toHaveAttribute('data-power', 'booting'), {
      timeout: driveReadMs + 1000,
    });

    await user.keyboard('a');

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.queryByRole('textbox', { name: 'DOS command' })).toBeNull();
    expect(content()).not.toHaveAttribute('inert');
  });

  test('boots at once under reduced motion', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true, [reducedMotionQuery]: true });
    const { user, content, aperture, ejectButton, insertButton } = renderChassis();

    await user.click(ejectButton());
    await user.click(insertButton());
    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'DOS command' })).toBeNull();
    expect(content()).not.toHaveAttribute('inert');
  });

  test('never lights the drive under reduced motion', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true, [reducedMotionQuery]: true });
    const { user, ejectButton, insertButton } = renderChassis();
    const driveA = () => screen.getByRole('button', { name: /portfolio disk/ });

    await user.click(ejectButton());

    expect(driveA()).not.toHaveAttribute('data-busy');

    await user.keyboard('A:{Enter}');

    expect(driveA()).not.toHaveAttribute('data-busy');

    await user.click(insertButton());

    expect(driveA()).not.toHaveAttribute('data-busy');

    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');

    expect(driveA()).not.toHaveAttribute('data-busy');
  });

  test('cancels the boot when the disk is ejected during the read', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, aperture, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(insertButton());
    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');
    await user.click(ejectButton());
    await user.click(insertButton());

    await waitMs(driveReadMs + 100);

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
  });

  test('cancels the boot when PWR is pressed during the read', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, picture, aperture, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(insertButton());
    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');
    await user.click(screen.getByRole('button', { name: 'Power off' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-off' });
    await user.click(screen.getByRole('button', { name: 'Power on' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-on' });

    await waitMs(driveReadMs + 100);

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
  });

  test('cancels the boot when the case hides during the read', async () => {
    const mediaQueries = stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, aperture, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(insertButton());
    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');

    mediaQueries.change(pcCaseMediaQuery, false);

    await waitMs(driveReadMs + 100);

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.getByRole('textbox', { name: 'DOS command' })).toBeInTheDocument();
  });

  test('stops listening for the case size when unmounted', () => {
    const mediaQueries = stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { unmount } = renderChassis();

    expect(mediaQueries.changeListenerCount(pcCaseMediaQuery)).toBe(1);

    unmount();

    expect(mediaQueries.changeListenerCount(pcCaseMediaQuery)).toBe(0);
  });

  test('puts the disk back when the case hides', async () => {
    const mediaQueries = stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, ejectButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());

    expect(
      screen.getByText(
        'INSERT THE DISK, TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT',
      ),
    ).toBeInTheDocument();

    mediaQueries.change(pcCaseMediaQuery, false);

    expect(
      screen.getByText(
        'TYPE "A:" AND PRESS ENTER TO CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT',
      ),
    ).toBeInTheDocument();
    expect(ejectButton()).toBeInTheDocument();
  });

  test('keeps the DOS screen across a monitor power cycle', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, picture, aperture, ejectButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(screen.getByRole('button', { name: 'Power off' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-off' });
    await user.click(screen.getByRole('button', { name: 'Power on' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-on' });

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.getByRole('log')).toHaveTextContent('Non-System disk or disk error');
    expect(screen.getByText('C:\\>')).toBeInTheDocument();
  });

  test('lights the drive and hard disk', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, hardDisk, aperture, ejectButton, insertButton } = renderChassis();

    expect(hardDisk()).toHaveAttribute('data-busy');

    await user.keyboard('a');

    expect(hardDisk()).not.toHaveAttribute('data-busy');

    await user.click(ejectButton());

    expect(insertButton()).toHaveAttribute('data-busy');

    await waitMs(driveReadMs + 100);

    expect(insertButton()).not.toHaveAttribute('data-busy');

    await user.click(insertButton());

    expect(ejectButton()).not.toHaveAttribute('data-busy');

    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');

    await waitFor(() => expect(aperture()).toHaveAttribute('data-power', 'booting'), {
      timeout: driveReadMs + 1000,
    });

    expect(hardDisk()).toHaveAttribute('data-busy');
  });

  test('case PWR turns the computer off to NO SIGNAL and keeps the page mounted', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, aperture, noSignal, casePower } = renderChassis();

    await user.keyboard('a');
    await user.click(casePower());

    expect(noSignal()).toBeInTheDocument();
    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(screen.getByText('Page content')).toBeInTheDocument();
    expect(content()).toHaveAttribute('inert');
    expect(casePower()).toHaveAttribute('aria-pressed', 'false');
  });

  test('case PWR turns it back on through the boot screen to the page', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, aperture, noSignal, casePower } = renderChassis();

    await user.keyboard('a');
    await user.click(casePower());
    await user.click(casePower());

    expect(aperture()).toHaveAttribute('data-power', 'booting');
    expect(aperture()).toHaveAttribute('data-boot', 'warm');
    expect(noSignal()).toBeNull();

    await user.click(screen.getByRole('status'));

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(content()).not.toHaveAttribute('inert');
  });

  test('RESET reboots into the portfolio and keeps the page', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, aperture, resetButton } = renderChassis();

    await user.keyboard('a');
    await user.click(resetButton());

    expect(aperture()).toHaveAttribute('data-power', 'booting');
    expect(resetButton()).toHaveAttribute('aria-disabled', 'true');
    expect(resetButton()).toHaveFocus();
    expect(screen.getByText('Page content')).toBeInTheDocument();

    await user.click(screen.getByRole('status'));

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(content()).not.toHaveAttribute('inert');
  });

  test('RESET with the disk out lands in DOS', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, aperture, dosInput, ejectButton, resetButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(resetButton());

    expect(aperture()).toHaveAttribute('data-power', 'booting');

    await user.click(screen.getByRole('status'));

    expect(dosInput()).toBeInTheDocument();
    expect(screen.getByRole('log')).not.toHaveTextContent('Non-System disk or disk error');
  });

  test('case PWR on with the disk out lands at a clean C:\\> prompt', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, dosInput, ejectButton, casePower } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(casePower());
    await user.click(casePower());
    await user.click(screen.getByRole('status'));

    expect(dosInput()).toBeInTheDocument();
    expect(screen.getByRole('log')).not.toHaveTextContent('Non-System disk or disk error');
    expect(screen.getByText('C:\\>')).toBeInTheDocument();
  });

  test('marks the case off so the drive and hard disk lights go dark', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, container, casePower } = renderChassis();
    const pcCase = () => container.querySelector('.pc-chassis');

    await user.keyboard('a');

    expect(pcCase()).toHaveAttribute('data-computer', 'on');

    await user.click(casePower());

    expect(pcCase()).toHaveAttribute('data-computer', 'off');
  });

  test('cancels the PORTFOLIO boot when the computer is turned off during the read', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, aperture, noSignal, casePower, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(ejectButton());
    await user.click(insertButton());
    await user.keyboard('A:{Enter}PORTFOLIO{Enter}');
    await user.click(casePower());

    await waitMs(driveReadMs + 100);

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(noSignal()).toBeInTheDocument();
  });

  test('turns the computer back on when the case hides', async () => {
    const mediaQueries = stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, noSignal, casePower } = renderChassis();

    await user.keyboard('a');
    await user.click(casePower());

    act(() => mediaQueries.change(pcCaseMediaQuery, false));

    expect(noSignal()).toBeNull();
    expect(content()).not.toHaveAttribute('inert');
  });

  test('monitor PWR cycles back to NO SIGNAL while the computer is off', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, content, picture, aperture, noSignal, casePower } = renderChassis();

    await user.keyboard('a');
    await user.click(casePower());
    await user.click(screen.getByRole('button', { name: 'Power off' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-off' });

    expect(aperture()).toHaveAttribute('data-power', 'off');
    expect(noSignal()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Power on' }));
    fireEvent.animationEnd(picture(), { animationName: 'screen-power-on' });

    expect(aperture()).toHaveAttribute('data-power', 'on');
    expect(noSignal()).toBeInTheDocument();
    expect(content()).toHaveAttribute('inert');
  });

  test('does not light the drive with the computer off', async () => {
    stubMediaQueries({ [pcCaseMediaQuery]: true });
    const { user, casePower, ejectButton, insertButton } = renderChassis();

    await user.keyboard('a');
    await user.click(casePower());
    await user.click(ejectButton());

    expect(insertButton()).not.toHaveAttribute('data-busy');
    expect(screen.queryByRole('textbox', { name: 'DOS command' })).toBeNull();
  });
});
