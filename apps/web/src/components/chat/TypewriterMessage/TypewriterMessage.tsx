import React, { useEffect, useRef, useState } from 'react';
import {
  TYPEWRITER_START,
  advanceTypewriter,
  revealTargetLength,
  sliceWholeCharacters,
  typedLength,
  type TypewriterProgress,
} from '@/services/typewriter';
import { ChatMessage, type ChatMessageProps } from '../ChatMessage/ChatMessage';

export interface TypewriterMessageProps extends Omit<ChatMessageProps, 'message'> {
  text: string;
  complete: boolean;
  shownLengthRef?: React.RefObject<number>;
  onReveal?: () => void;
  onTypingDone?: () => void;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const TypewriterMessage: React.FC<TypewriterMessageProps> = ({
  text,
  complete,
  footerLines,
  shownLengthRef,
  onReveal,
  onTypingDone,
  ...messageProps
}) => {
  const [reducedMotion] = useState(prefersReducedMotion);
  const [revealedLength, setRevealedLength] = useState(0);
  const progressRef = useRef<TypewriterProgress>(TYPEWRITER_START);
  const typingDoneReportedRef = useRef(false);
  const onRevealRef = useRef(onReveal);
  const targetLength = revealTargetLength(text, complete);
  const targetLengthRef = useRef(targetLength);

  const shownLength = reducedMotion ? targetLength : Math.min(revealedLength, targetLength);
  const shownText = sliceWholeCharacters(text, shownLength);
  const behind = shownLength < targetLength;
  const typingDone = complete && shownLength === text.length;

  useEffect(() => {
    targetLengthRef.current = targetLength;
  }, [targetLength]);

  useEffect(() => {
    onRevealRef.current = onReveal;
  }, [onReveal]);

  useEffect(() => {
    if (shownLengthRef) {
      shownLengthRef.current = shownLength;
    }
  }, [shownLength, shownLengthRef]);

  useEffect(() => {
    if (!behind) {
      return;
    }

    let frameHandle = 0;
    let previousTimestamp: number | null = null;

    const runFrame = (timestamp: number) => {
      const elapsedMs = previousTimestamp === null ? 0 : timestamp - previousTimestamp;
      const lengthBefore = typedLength(progressRef.current);

      previousTimestamp = timestamp;
      progressRef.current = advanceTypewriter(
        progressRef.current,
        targetLengthRef.current,
        elapsedMs,
      );

      const lengthAfter = typedLength(progressRef.current);

      if (lengthAfter > lengthBefore) {
        if (shownLengthRef) {
          shownLengthRef.current = lengthAfter;
        }

        setRevealedLength(lengthAfter);
      }

      frameHandle = window.requestAnimationFrame(runFrame);
    };

    frameHandle = window.requestAnimationFrame(runFrame);

    return () => window.cancelAnimationFrame(frameHandle);
  }, [behind, shownLengthRef]);

  useEffect(() => {
    if (shownLength > 0 || typingDone) {
      onRevealRef.current?.();
    }
  }, [shownLength, typingDone]);

  useEffect(() => {
    if (typingDone && !typingDoneReportedRef.current) {
      typingDoneReportedRef.current = true;
      onTypingDone?.();
    }
  }, [typingDone, onTypingDone]);

  if (shownText.length === 0 && !complete) {
    return (
      <div className="flex justify-start">
        <div className="text-green-500 animate-pulse text-xs md:text-sm">{'>'} THINKING...</div>
      </div>
    );
  }

  const shownFooterLines = typingDone ? footerLines : undefined;
  const hasFooterLines = shownFooterLines !== undefined && shownFooterLines.length > 0;

  if (shownText.length === 0 && !hasFooterLines) {
    return null;
  }

  return (
    <ChatMessage
      {...messageProps}
      message={shownText}
      footerLines={shownFooterLines}
    />
  );
};
