import { useEffect, useRef, useState } from 'react';
import {
  TYPEWRITER_START,
  advanceTypewriter,
  revealTargetLength,
  sliceWholeCharacters,
  typedLengthOf,
  type TypewriterProgress,
} from './typewriter';

export type TypewriterState = {
  shownLength: number;
  shownText: string;
  typingDone: boolean;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useTypewriter({
  text,
  complete,
}: {
  text: string;
  complete: boolean;
}): TypewriterState {
  const [reducedMotion] = useState(prefersReducedMotion);
  const [typedLength, setTypedLength] = useState(0);
  const progressRef = useRef<TypewriterProgress>(TYPEWRITER_START);
  const targetLength = revealTargetLength(text, complete);
  const targetLengthRef = useRef(targetLength);

  const shownLength = reducedMotion ? targetLength : Math.min(typedLength, targetLength);
  const shownText = sliceWholeCharacters(text, shownLength);
  const behindTarget = shownLength < targetLength;
  const typingDone = complete && shownLength === text.length;

  useEffect(() => {
    targetLengthRef.current = targetLength;
  }, [targetLength]);

  useEffect(() => {
    if (!behindTarget) {
      return;
    }

    let frameHandle = 0;
    let previousTimestamp: number | null = null;

    const runFrame = (timestamp: number) => {
      const elapsedMs = previousTimestamp === null ? 0 : timestamp - previousTimestamp;
      const typedLengthBefore = typedLengthOf(progressRef.current);

      previousTimestamp = timestamp;
      progressRef.current = advanceTypewriter(
        progressRef.current,
        targetLengthRef.current,
        elapsedMs,
      );

      const typedLengthAfter = typedLengthOf(progressRef.current);

      if (typedLengthAfter > typedLengthBefore) {
        setTypedLength(typedLengthAfter);
      }

      frameHandle = window.requestAnimationFrame(runFrame);
    };

    frameHandle = window.requestAnimationFrame(runFrame);

    return () => window.cancelAnimationFrame(frameHandle);
  }, [behindTarget]);

  return { shownLength, shownText, typingDone };
}
