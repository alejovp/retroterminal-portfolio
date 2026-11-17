import { render, stubReducedMotion } from '@tests/test-utils';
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
});
