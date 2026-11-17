import { act, render, stubAnimationFrames, stubReducedMotion } from '@tests/test-utils';
import { describe, expect, spyOn, test } from 'bun:test';
import { CurvedGrid } from './CurvedGrid';

function stubCanvasContext() {
  const drawingContext = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
  };

  const returnDrawingContext = () => drawingContext;

  spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    returnDrawingContext as unknown as HTMLCanvasElement['getContext'],
  );
}

function stubCanvasBounds() {
  spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect,
  );
}

function movePointer(pointerType: string, clientX: number, clientY: number) {
  act(() => {
    window.dispatchEvent(new PointerEvent('pointermove', { pointerType, clientX, clientY }));
  });
}

function requestedFrameCount(): number {
  const requestFrame = window.requestAnimationFrame as unknown as { mock: { calls: unknown[] } };

  return requestFrame.mock.calls.length;
}

function pointerMoveCalls(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls.filter(([eventName]) => eventName === 'pointermove');
}

describe('CurvedGrid', () => {
  test('renders a canvas hidden from assistive technology', () => {
    stubReducedMotion(false);
    stubCanvasContext();

    const { container } = render(<CurvedGrid />);

    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
  });

  test('stays still when the visitor prefers reduced motion', () => {
    stubReducedMotion(true);
    stubCanvasContext();

    const addListener = spyOn(window, 'addEventListener');
    const requestFrame = spyOn(window, 'requestAnimationFrame');

    render(<CurvedGrid />);

    expect(pointerMoveCalls(addListener)).toHaveLength(0);
    expect(requestFrame).not.toHaveBeenCalled();
  });

  test('follows the pointer and stops listening once unmounted', () => {
    stubReducedMotion(false);
    stubCanvasContext();

    const addListener = spyOn(window, 'addEventListener');
    const removeListener = spyOn(window, 'removeEventListener');

    const { unmount } = render(<CurvedGrid />);

    expect(pointerMoveCalls(addListener)).toHaveLength(1);

    unmount();

    expect(pointerMoveCalls(removeListener)).toHaveLength(1);
  });

  test('ignores touch pointers', () => {
    stubReducedMotion(false);
    stubCanvasContext();
    stubAnimationFrames();
    stubCanvasBounds();

    render(<CurvedGrid />);
    movePointer('touch', 200, 0);

    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  test('animates after a mouse move, stops once settled and restarts on the next move', () => {
    stubReducedMotion(false);
    stubCanvasContext();
    stubCanvasBounds();

    const frames = stubAnimationFrames();

    render(<CurvedGrid />);
    movePointer('mouse', 200, 0);

    expect(window.requestAnimationFrame).toHaveBeenCalled();

    frames.advance(10_000);

    const framesWhenSettled = requestedFrameCount();

    frames.advance(1_000);

    expect(requestedFrameCount()).toBe(framesWhenSettled);

    movePointer('mouse', 0, 100);

    expect(requestedFrameCount()).toBe(framesWhenSettled + 1);
  });

  test('cancels a running frame when unmounted', () => {
    stubReducedMotion(false);
    stubCanvasContext();
    stubAnimationFrames();
    stubCanvasBounds();

    const { unmount } = render(<CurvedGrid />);

    movePointer('pen', 200, 0);
    unmount();

    expect(window.cancelAnimationFrame).toHaveBeenCalledTimes(1);
  });
});
