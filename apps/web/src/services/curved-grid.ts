export type GridPoint = { x: number; y: number; z: number };

export type GridTilt = { x: number; y: number };

export type PointerPosition = { x: number; y: number };

export type ProjectedPoint = { screenX: number; screenY: number; depth: number };

type CanvasBounds = { left: number; top: number; width: number; height: number };

export const gridBackgroundColor = '#110f0d';

export const gridLineRgb = '255, 170, 0';

export const baseGridTilt: GridTilt = { x: 0.2, y: 0 };

export const restingPointer: PointerPosition = { x: 0, y: 0 };

const cameraDistance = 8;
const focalLength = 1 / Math.tan((45 * Math.PI) / 180 / 2);
const nearPlane = 0.1;
const fogNear = 5;
const fogFar = 20;
const planeWidth = 50;
const planeHeight = 40;
const segmentCount = 40;
const curvature = 0.02;
const gridOffset: GridPoint = { x: 0, y: -2, z: -5 };
const singleLineOpacity = 0.25;
const lineOpacity = 1 - (1 - singleLineOpacity) * (1 - singleLineOpacity);
const pointerTiltStrength = 0.05;
const tiltEasing = 0.05;
const settledTiltDifference = 0.0001;

function vertexIndex(row: number, column: number): number {
  return row * (segmentCount + 1) + column;
}

export function buildGridVertices(): GridPoint[] {
  const vertices: GridPoint[] = [];

  for (let row = 0; row <= segmentCount; row++) {
    for (let column = 0; column <= segmentCount; column++) {
      const x = (column / segmentCount) * planeWidth - planeWidth / 2;
      const y = planeHeight / 2 - (row / segmentCount) * planeHeight;

      vertices.push({ x, y, z: -curvature * (x * x + y * y) });
    }
  }

  return vertices;
}

export function buildGridEdges(): [number, number][] {
  const edges: [number, number][] = [];

  for (let row = 0; row < segmentCount; row++) {
    for (let column = 0; column < segmentCount; column++) {
      const topLeft = vertexIndex(row, column);
      const topRight = vertexIndex(row, column + 1);
      const bottomLeft = vertexIndex(row + 1, column);
      const bottomRight = vertexIndex(row + 1, column + 1);

      edges.push([topLeft, bottomLeft], [bottomLeft, topRight], [topRight, topLeft]);

      if (row === segmentCount - 1) {
        edges.push([bottomLeft, bottomRight]);
      }

      if (column === segmentCount - 1) {
        edges.push([bottomRight, topRight]);
      }
    }
  }

  return edges;
}

function rotateByTilt(point: GridPoint, tilt: GridTilt): GridPoint {
  const cosineY = Math.cos(tilt.y);
  const sineY = Math.sin(tilt.y);
  const turnedX = point.x * cosineY + point.z * sineY;
  const turnedZ = -point.x * sineY + point.z * cosineY;
  const cosineX = Math.cos(tilt.x);
  const sineX = Math.sin(tilt.x);

  return {
    x: turnedX,
    y: point.y * cosineX - turnedZ * sineX,
    z: point.y * sineX + turnedZ * cosineX,
  };
}

export function projectGridVertices(
  vertices: GridPoint[],
  tilt: GridTilt,
  width: number,
  height: number,
): ProjectedPoint[] {
  if (width <= 0 || height <= 0) {
    return [];
  }

  const aspectRatio = width / height;

  return vertices.map((vertex) => {
    const rotated = rotateByTilt(vertex, tilt);
    const cameraX = rotated.x + gridOffset.x;
    const cameraY = rotated.y + gridOffset.y;
    const depth = cameraDistance - (rotated.z + gridOffset.z);

    return {
      screenX: (((focalLength / aspectRatio) * cameraX) / depth + 1) * 0.5 * width,
      screenY: (1 - (focalLength * cameraY) / depth) * 0.5 * height,
      depth,
    };
  });
}

export function isEdgeVisible(start: ProjectedPoint, end: ProjectedPoint): boolean {
  return start.depth >= nearPlane && end.depth >= nearPlane;
}

export function edgeAlpha(start: ProjectedPoint, end: ProjectedPoint): number {
  const meanDepth = (start.depth + end.depth) / 2;
  const fogAmount = Math.min(1, Math.max(0, (meanDepth - fogNear) / (fogFar - fogNear)));

  return lineOpacity * (1 - fogAmount);
}

function clampToUnitRange(value: number): number {
  return Math.min(1, Math.max(-1, value));
}

export function pointerPositionIn(
  bounds: CanvasBounds,
  clientX: number,
  clientY: number,
): PointerPosition {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return restingPointer;
  }

  return {
    x: clampToUnitRange(((clientX - bounds.left) / bounds.width) * 2 - 1),
    y: clampToUnitRange(-(((clientY - bounds.top) / bounds.height) * 2 - 1)),
  };
}

function tiltTargetFor(pointer: PointerPosition): GridTilt {
  return {
    x: baseGridTilt.x - pointer.y * pointerTiltStrength,
    y: pointer.x * pointerTiltStrength,
  };
}

export function easeTilt(tilt: GridTilt, pointer: PointerPosition): GridTilt {
  const target = tiltTargetFor(pointer);

  return {
    x: tilt.x + (target.x - tilt.x) * tiltEasing,
    y: tilt.y + (target.y - tilt.y) * tiltEasing,
  };
}

export function isTiltSettled(tilt: GridTilt, pointer: PointerPosition): boolean {
  const target = tiltTargetFor(pointer);

  return (
    Math.abs(target.x - tilt.x) < settledTiltDifference &&
    Math.abs(target.y - tilt.y) < settledTiltDifference
  );
}
