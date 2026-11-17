const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

export function scrollScreenToTop(elementInsideScreen: HTMLElement): void {
  const screenScroller = elementInsideScreen.closest('main');

  if (!screenScroller) {
    return;
  }

  const prefersReducedMotion = window.matchMedia?.(reducedMotionQuery).matches ?? false;
  let behavior: ScrollBehavior = 'smooth';

  if (prefersReducedMotion) {
    behavior = 'instant';
  }

  screenScroller.scrollTo({ top: 0, behavior });
}
