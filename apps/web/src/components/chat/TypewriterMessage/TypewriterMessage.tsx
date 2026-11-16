import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useTypewriter } from '@/services/use-typewriter';
import { ChatMessage, type ChatMessageProps } from '../ChatMessage/ChatMessage';

export interface TypewriterMessageProps extends Omit<ChatMessageProps, 'message'> {
  text: string;
  complete: boolean;
  shownLengthRef?: React.RefObject<number>;
  onReveal?: () => void;
  onTypingDone?: () => void;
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
  const { shownLength, shownText, typingDone } = useTypewriter({ text, complete });
  const typingDoneReportedRef = useRef(false);
  const onRevealRef = useRef(onReveal);

  useEffect(() => {
    onRevealRef.current = onReveal;
  }, [onReveal]);

  useLayoutEffect(() => {
    if (shownLengthRef) {
      shownLengthRef.current = shownLength;
    }
  }, [shownLength, shownLengthRef]);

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
