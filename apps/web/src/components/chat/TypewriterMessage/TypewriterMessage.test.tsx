import { describe, expect, it, mock, spyOn } from 'bun:test';
import React from 'react';
import { render, screen, stubAnimationFrames, stubReducedMotion } from '@tests/test-utils';
import { TypewriterMessage, type TypewriterMessageProps } from './TypewriterMessage';

const TEXT = 'HELLO VISITOR, THIS IS SYS_99 SPEAKING';

const baseProps: TypewriterMessageProps = {
  align: 'left',
  color: 'green',
  sender: 'SYS_99',
  timestamp: new Date('2026-11-13T10:30:05'),
  text: TEXT,
  complete: true,
};

function shownText(): string {
  return document.querySelector('.whitespace-pre-wrap')?.textContent ?? '';
}

describe('TypewriterMessage', () => {
  it('types the text gradually', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    render(<TypewriterMessage {...baseProps} />);

    frames.advance(100);

    const partial = shownText();
    expect(partial.length).toBeGreaterThan(0);
    expect(partial.length).toBeLessThan(TEXT.length);
    expect(TEXT.startsWith(partial)).toBe(true);

    frames.advance(5000);

    expect(shownText()).toBe(TEXT);
  });

  it('shows the thinking line before any text', () => {
    stubAnimationFrames();
    stubReducedMotion(false);
    render(
      <TypewriterMessage
        {...baseProps}
        text=""
        complete={false}
      />,
    );

    expect(screen.getByText('> THINKING...')).toBeInTheDocument();
  });

  it('shows the footer lines only after typing', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    render(
      <TypewriterMessage
        {...baseProps}
        footerLines={['THOUGHT FOR 1 S · MODEL']}
      />,
    );

    frames.advance(100);

    expect(screen.queryByText('THOUGHT FOR 1 S · MODEL')).not.toBeInTheDocument();

    frames.advance(5000);

    expect(screen.getByText('THOUGHT FOR 1 S · MODEL')).toBeInTheDocument();
  });

  it('calls onTypingDone once, and only when complete', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const onTypingDone = mock();
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        complete={false}
        onTypingDone={onTypingDone}
      />,
    );

    frames.advance(5000);

    expect(onTypingDone).not.toHaveBeenCalled();

    rerender(
      <TypewriterMessage
        {...baseProps}
        complete
        onTypingDone={onTypingDone}
      />,
    );
    frames.advance(1000);

    expect(onTypingDone).toHaveBeenCalledTimes(1);
  });

  it('a complete reply without text finishes at once', () => {
    stubAnimationFrames();
    stubReducedMotion(false);
    const onTypingDone = mock();
    render(
      <TypewriterMessage
        {...baseProps}
        text=""
        footerLines={['[NO TEXT RETURNED]']}
        onTypingDone={onTypingDone}
      />,
    );

    expect(screen.getByText('[NO TEXT RETURNED]')).toBeInTheDocument();
    expect(onTypingDone).toHaveBeenCalledTimes(1);
  });

  it('shows everything at once with reduced motion', () => {
    stubAnimationFrames();
    stubReducedMotion(true);
    const onTypingDone = mock();
    render(
      <TypewriterMessage
        {...baseProps}
        footerLines={['DETAILS']}
        onTypingDone={onTypingDone}
      />,
    );

    expect(shownText()).toBe(TEXT);
    expect(screen.getByText('DETAILS')).toBeInTheDocument();
    expect(onTypingDone).toHaveBeenCalledTimes(1);
  });

  it('keeps the shown length ref up to date', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const shownLengthRef = { current: -1 };
    render(
      <TypewriterMessage
        {...baseProps}
        shownLengthRef={shownLengthRef}
      />,
    );

    frames.advance(100);

    expect(shownLengthRef.current).toBe(shownText().length);
    expect(shownLengthRef.current).toBeGreaterThan(0);
  });

  it('cancels the frame loop on unmount', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const cancelFrame = spyOn(window, 'cancelAnimationFrame');
    const { unmount } = render(<TypewriterMessage {...baseProps} />);

    frames.advance(100);
    unmount();

    expect(cancelFrame).toHaveBeenCalled();
    expect(() => frames.advance(1000)).not.toThrow();
  });

  it('types text that grows after it caught up', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        text="HELLO"
        complete={false}
      />,
    );

    frames.advance(5000);

    expect(shownText()).toBe('HELLO');

    rerender(
      <TypewriterMessage
        {...baseProps}
        text={TEXT}
        complete={false}
      />,
    );
    frames.advance(5000);

    expect(shownText()).toBe(TEXT);
  });

  it('keeps typing when text grows faster than a frame', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        text="HELLO"
        complete={false}
      />,
    );

    frames.advance(5000);

    const lengthBefore = shownText().length;

    for (const length of [10, 15, 20, 25, 30, 35]) {
      rerender(
        <TypewriterMessage
          {...baseProps}
          text={TEXT.slice(0, length)}
          complete={false}
        />,
      );
      frames.advance(16);
    }

    expect(shownText().length).toBeGreaterThan(lengthBefore);
  });
});
