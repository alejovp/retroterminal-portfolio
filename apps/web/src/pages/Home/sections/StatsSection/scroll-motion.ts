import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

export type ScrollMotionEnvironment = {
  supportsScrollTimeline: boolean;
  prefersReducedMotion: boolean;
  scrollEffects: string | null;
};

export const panelSwitchProgress = 0.46;

export const panelRestingProgress = [0.3, 1];

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

export function isScrollMotionOn(environment: ScrollMotionEnvironment): boolean {
  if (!environment.supportsScrollTimeline || environment.prefersReducedMotion) {
    return false;
  }

  return environment.scrollEffects !== 'off';
}

function readScrollMotion(): boolean {
  const supportsScrollTimeline =
    typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');
  const prefersReducedMotion = window.matchMedia?.(reducedMotionQuery).matches ?? false;

  return isScrollMotionOn({
    supportsScrollTimeline,
    prefersReducedMotion,
    scrollEffects: document.documentElement.getAttribute('data-scroll-effects'),
  });
}

function subscribeToScrollMotion(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  const reducedMotion = window.matchMedia?.(reducedMotionQuery);

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-scroll-effects'],
  });
  reducedMotion?.addEventListener('change', onChange);

  return () => {
    observer.disconnect();
    reducedMotion?.removeEventListener('change', onChange);
  };
}

function readNoScrollMotion(): boolean {
  return false;
}

export function useScrollMotion(): boolean {
  return useSyncExternalStore(subscribeToScrollMotion, readScrollMotion, readNoScrollMotion);
}

export function pinnedProgress(scrolledPastSectionTop: number, scrollRange: number): number {
  if (scrollRange <= 0) {
    return 0;
  }

  return Math.min(1, Math.max(0, scrolledPastSectionTop / scrollRange));
}

export function panelIndexForProgress(progress: number): number {
  if (progress < panelSwitchProgress) {
    return 0;
  }

  return 1;
}

function measurePin(section: HTMLElement) {
  const scroller = section.closest('main');

  if (!scroller) {
    return null;
  }

  const scrolledPastSectionTop =
    scroller.getBoundingClientRect().top - section.getBoundingClientRect().top;
  const scrollRange = section.offsetHeight - scroller.clientHeight;

  return { scroller, scrolledPastSectionTop, scrollRange };
}

export function usePinnedPanelIndex(
  sectionRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): number {
  const [panelIndex, setPanelIndex] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;

    if (!enabled || !section) {
      return;
    }

    const scroller = section.closest('main');

    if (!scroller) {
      return;
    }

    const pinnedSection = section;

    function updatePanelIndex() {
      const pin = measurePin(pinnedSection);

      if (!pin) {
        return;
      }

      const progress = pinnedProgress(pin.scrolledPastSectionTop, pin.scrollRange);

      setPanelIndex(panelIndexForProgress(progress));
    }

    updatePanelIndex();
    scroller.addEventListener('scroll', updatePanelIndex, { passive: true });

    return () => scroller.removeEventListener('scroll', updatePanelIndex);
  }, [sectionRef, enabled]);

  return panelIndex;
}

export function scrollToPanel(section: HTMLElement | null, index: number): void {
  if (!section) {
    return;
  }

  const pin = measurePin(section);
  const restingProgress = panelRestingProgress[index];

  if (!pin || restingProgress === undefined) {
    return;
  }

  const offset = restingProgress * pin.scrollRange - pin.scrolledPastSectionTop;

  pin.scroller.scrollBy({ top: offset, behavior: 'smooth' });
}
