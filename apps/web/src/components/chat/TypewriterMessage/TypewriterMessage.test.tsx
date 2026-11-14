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

  it('keeps the thinking line until a whole emoji is shown', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const shownLengthRef = { current: 0 };
    render(
      <TypewriterMessage
        {...baseProps}
        text="😀"
        complete={false}
        shownLengthRef={shownLengthRef}
      />,
    );

    frames.advance(48);

    expect(shownLengthRef.current).toBe(1);

    expect(screen.getByText('> THINKING...')).toBeInTheDocument();
    expect(document.querySelector('.whitespace-pre-wrap')).toBeNull();
  });

  it('waits for the other half of an emoji while streaming', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const onTypingDone = mock();
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        text={'Hi \uD83D'}
        complete={false}
        onTypingDone={onTypingDone}
      />,
    );

    frames.advance(5000);

    expect(shownText()).toBe('Hi ');
    expect(onTypingDone).not.toHaveBeenCalled();

    rerender(
      <TypewriterMessage
        {...baseProps}
        text="Hi 😀"
        complete={false}
        onTypingDone={onTypingDone}
      />,
    );
    frames.advance(5000);

    expect(shownText()).toBe('Hi 😀');
  });

  it('finishes typing a complete text that ends in half an emoji', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const onTypingDone = mock();
    render(
      <TypewriterMessage
        {...baseProps}
        text={'Hi \uD83D'}
        onTypingDone={onTypingDone}
      />,
    );

    frames.advance(5000);

    expect(onTypingDone).toHaveBeenCalledTimes(1);
  });

  it('calls onReveal as frames reveal text', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const onReveal = mock();
    render(
      <TypewriterMessage
        {...baseProps}
        complete={false}
        onReveal={onReveal}
      />,
    );

    frames.advance(100);

    const callsAfterFirstFrames = onReveal.mock.calls.length;

    expect(callsAfterFirstFrames).toBeGreaterThan(0);

    frames.advance(100);

    expect(onReveal.mock.calls.length).toBeGreaterThan(callsAfterFirstFrames);
  });

  it('calls onReveal when the text grows with reduced motion', () => {
    stubAnimationFrames();
    stubReducedMotion(true);
    const onReveal = mock();
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        text="HELLO"
        complete={false}
        onReveal={onReveal}
      />,
    );

    const callsBeforeGrowth = onReveal.mock.calls.length;

    rerender(
      <TypewriterMessage
        {...baseProps}
        complete={false}
        onReveal={onReveal}
      />,
    );

    expect(onReveal.mock.calls.length).toBeGreaterThan(callsBeforeGrowth);
  });

  it('calls onReveal when the footer lines appear', () => {
    const frames = stubAnimationFrames();
    stubReducedMotion(false);
    const onReveal = mock();
    const { rerender } = render(
      <TypewriterMessage
        {...baseProps}
        complete={false}
        onReveal={onReveal}
      />,
    );

    frames.advance(5000);

    const callsBeforeDone = onReveal.mock.calls.length;

    rerender(
      <TypewriterMessage
        {...baseProps}
        footerLines={['DETAILS']}
        onReveal={onReveal}
      />,
    );

    expect(screen.getByText('DETAILS')).toBeInTheDocument();
    expect(onReveal.mock.calls.length).toBeGreaterThan(callsBeforeDone);
  });
});
