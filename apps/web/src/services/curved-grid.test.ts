import { describe, expect, test } from 'bun:test';
import {
  baseGridTilt,
  buildGridEdges,
  buildGridVertices,
  easeTilt,
  edgeAlpha,
  isEdgeVisible,
  isTiltSettled,
  pointerPositionIn,
  projectGridVertices,
  restingPointer,
  type ProjectedPoint,
} from './curved-grid';

function pointAtDepth(depth: number): ProjectedPoint {
  return { screenX: 0, screenY: 0, depth };
}

describe('buildGridVertices', () => {
  test('builds a 41 by 41 grid bent away from the camera', () => {
    const vertices = buildGridVertices();

    expect(vertices).toHaveLength(1681);
    expect(vertices[0]).toEqual({ x: -25, y: 20, z: -20.5 });
  });
});

describe('buildGridEdges', () => {
  test('lists every triangle edge once', () => {
    const edges = buildGridEdges();
    const uniquePairs = new Set(
      edges.map(([start, end]) => `${Math.min(start, end)}-${Math.max(start, end)}`),
    );

    expect(edges).toHaveLength(4880);
    expect(uniquePairs.size).toBe(4880);
  });
});

describe('projectGridVertices', () => {
  test('projects the grid centre below the middle of the screen', () => {
    const [centre] = projectGridVertices([{ x: 0, y: 0, z: 0 }], baseGridTilt, 1000, 500);
    const focalLength = 1 / Math.tan((22.5 * Math.PI) / 180);

    expect(centre.screenX).toBeCloseTo(500);
    expect(centre.screenY).toBeCloseTo(((1 + (focalLength * 2) / 13) / 2) * 500);
    expect(centre.depth).toBeCloseTo(13);
  });

  test('projects nothing on a canvas without size', () => {
    expect(projectGridVertices(buildGridVertices(), baseGridTilt, 1000, 0)).toEqual([]);
  });
});

describe('isEdgeVisible', () => {
  test('hides edges that reach behind the near plane', () => {
    expect(isEdgeVisible(pointAtDepth(0.05), pointAtDepth(10))).toBe(false);
    expect(isEdgeVisible(pointAtDepth(10), pointAtDepth(-3))).toBe(false);
    expect(isEdgeVisible(pointAtDepth(6), pointAtDepth(10))).toBe(true);
  });
});

describe('edgeAlpha', () => {
  test('is full strength before the fog starts', () => {
    expect(edgeAlpha(pointAtDepth(4), pointAtDepth(5))).toBeCloseTo(0.4375);
  });

  test('fades to nothing at the far end of the fog', () => {
    expect(edgeAlpha(pointAtDepth(20), pointAtDepth(22))).toBe(0);
  });

  test('is half strength halfway through the fog', () => {
    expect(edgeAlpha(pointAtDepth(10), pointAtDepth(15))).toBeCloseTo(0.21875);
  });
});

describe('pointerPositionIn', () => {
  test('maps the top right corner to 1, 1', () => {
    expect(pointerPositionIn({ left: 0, top: 0, width: 200, height: 100 }, 200, 0)).toEqual({
      x: 1,
      y: 1,
    });
  });

  test('holds the pointer at the canvas edge when it is outside the canvas, like over the PC case', () => {
    expect(pointerPositionIn({ left: 0, top: 0, width: 200, height: 100 }, 380, 250)).toEqual({
      x: 1,
      y: -1,
    });
    expect(pointerPositionIn({ left: 100, top: 100, width: 200, height: 100 }, 0, 0)).toEqual({
      x: -1,
      y: 1,
    });
  });

  test('keeps the pointer at rest over a canvas without size', () => {
    expect(pointerPositionIn({ left: 0, top: 0, width: 0, height: 0 }, 50, 50)).toEqual(
      restingPointer,
    );
  });
});

describe('easeTilt', () => {
  test('moves five percent of the way to the pointer target', () => {
    const tilt = easeTilt(baseGridTilt, { x: 1, y: 0 });

    expect(tilt.x).toBeCloseTo(0.2);
    expect(tilt.y).toBeCloseTo(0.0025);
  });
});

describe('isTiltSettled', () => {
  test('is settled at the base tilt with the pointer at rest', () => {
    expect(isTiltSettled(baseGridTilt, restingPointer)).toBe(true);
  });

  test('is not settled while the pointer pulls the grid', () => {
    expect(isTiltSettled(baseGridTilt, { x: 1, y: 0 })).toBe(false);
  });
});
