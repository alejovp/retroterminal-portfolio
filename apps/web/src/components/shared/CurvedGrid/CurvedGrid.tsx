import React, { useEffect, useRef } from 'react';
import {
  baseGridTilt,
  buildGridEdges,
  buildGridVertices,
  easeTilt,
  edgeAlpha,
  gridBackgroundColor,
  gridLineRgb,
  isEdgeVisible,
  isTiltSettled,
  pointerPositionIn,
  projectGridVertices,
  restingPointer,
  type GridTilt,
  type PointerPosition,
} from '@/services/curved-grid';

const maximumPixelRatio = 2;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CurvedGrid: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const drawingContext = canvas.getContext('2d');

    if (!drawingContext) {
      return;
    }

    const vertices = buildGridVertices();
    const edges = buildGridEdges();
    let tilt: GridTilt = baseGridTilt;
    let pointer: PointerPosition = restingPointer;
    let animationFrame: number | null = null;

    const drawGrid = () => {
      const projected = projectGridVertices(vertices, tilt, canvas.width, canvas.height);

      drawingContext.fillStyle = gridBackgroundColor;
      drawingContext.fillRect(0, 0, canvas.width, canvas.height);
      drawingContext.lineWidth = 1;

      if (projected.length === 0) {
        return;
      }

      for (const [startIndex, endIndex] of edges) {
        const start = projected[startIndex];
        const end = projected[endIndex];

        if (!isEdgeVisible(start, end)) {
          continue;
        }

        const alpha = edgeAlpha(start, end);

        if (alpha <= 0) {
          continue;
        }

        drawingContext.strokeStyle = `rgba(${gridLineRgb}, ${alpha})`;
        drawingContext.beginPath();
        drawingContext.moveTo(start.screenX, start.screenY);
        drawingContext.lineTo(end.screenX, end.screenY);
        drawingContext.stroke();
      }
    };

    const resizeCanvas = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, maximumPixelRatio);

      canvas.width = Math.round(canvas.clientWidth * pixelRatio);
      canvas.height = Math.round(canvas.clientHeight * pixelRatio);
      drawGrid();
    };

    const animateTilt = () => {
      tilt = easeTilt(tilt, pointer);
      drawGrid();

      if (isTiltSettled(tilt, pointer)) {
        animationFrame = null;

        return;
      }

      animationFrame = window.requestAnimationFrame(animateTilt);
    };

    const followPointer = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        return;
      }

      pointer = pointerPositionIn(canvas.getBoundingClientRect(), event.clientX, event.clientY);

      if (animationFrame === null) {
        animationFrame = window.requestAnimationFrame(animateTilt);
      }
    };

    let resizeObserver: ResizeObserver | null = null;

    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(canvas);
    }

    resizeCanvas();

    const motionAllowed = !prefersReducedMotion();

    if (motionAllowed) {
      window.addEventListener('pointermove', followPointer);
    }

    return () => {
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
      }

      if (resizeObserver !== null) {
        resizeObserver.disconnect();
      }

      if (motionAllowed) {
        window.removeEventListener('pointermove', followPointer);
      }
    };
  }, []);

  return (
    <div className="absolute inset-0 z-0 opacity-80">
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        aria-hidden="true"
      />
    </div>
  );
};
