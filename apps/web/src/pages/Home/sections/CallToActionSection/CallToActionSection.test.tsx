import { render, screen, stubReducedMotion } from '@tests/test-utils';
import { describe, expect, spyOn, test } from 'bun:test';
import { CallToActionSection } from './CallToActionSection';

async function renderInsideScreen() {
  const result = render(
    <main>
      <CallToActionSection />
    </main>,
    { route: '/' },
  );
  const screenElement = await screen.findByRole('main');
  const scrollToTop = spyOn(screenElement, 'scrollTo').mockImplementation(() => {});

  return { ...result, scrollToTop };
}

describe('CallToActionSection', () => {
  test('scrolls the screen back to the top smoothly from the TOP button', async () => {
    stubReducedMotion(false);

    const { user, scrollToTop } = await renderInsideScreen();

    await user.click(await screen.findByRole('button', { name: 'TOP' }));

    expect(scrollToTop).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  test('jumps to the top without smooth scrolling under reduced motion', async () => {
    stubReducedMotion(true);

    const { user, scrollToTop } = await renderInsideScreen();

    await user.click(await screen.findByRole('button', { name: 'TOP' }));

    expect(scrollToTop).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  test('styles the TOP hint like the hero scroll hint', async () => {
    await renderInsideScreen();

    const topHint = await screen.findByRole('button', { name: 'TOP' });

    expect(topHint).toHaveTextContent('TOP ↑');
    expect(topHint).toHaveClass(
      'font-mono',
      'font-bold',
      'opacity-70',
      'motion-safe:animate-pulse',
    );
  });

  test('keeps the TOP hint last, after the links', async () => {
    const { container } = await renderInsideScreen();

    const section = container.querySelector('[data-section="cta"]') as HTMLElement;

    expect(section.lastElementChild).toContainElement(
      await screen.findByRole('button', { name: 'TOP' }),
    );
  });
});
