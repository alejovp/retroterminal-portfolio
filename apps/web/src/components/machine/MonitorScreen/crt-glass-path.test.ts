import { describe, expect, test } from 'bun:test';
import { buildCrtGlassPath } from './crt-glass-path';

function quadraticPeak(start: number, control: number, end: number): number {
  return (start + 2 * control + end) / 4;
}

describe('buildCrtGlassPath', () => {
  const path = buildCrtGlassPath();
  const numbers = path.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];

  test('is a closed outline of one move and eight curves', () => {
    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path.match(/Q /g)).toHaveLength(8);
  });

  test('bulges each side out to the edge of the box at its middle', () => {
    const rightSide = path.split('Q ')[3].trim().split(' ').map(Number);
    const leftSide = path.split('Q ')[7].trim().split(' ').map(Number);

    expect(quadraticPeak(0.988, rightSide[0], rightSide[2])).toBeCloseTo(1);
    expect(quadraticPeak(0.012, leftSide[0], leftSide[2])).toBeCloseTo(0);
  });

  test('bulges the top and bottom only half as much as the sides', () => {
    const topEdge = path.split('Q ')[1].trim().split(' ').map(Number);
    const bottomEdge = path.split('Q ')[5].trim().split(' ').map(Number);

    expect(quadraticPeak(0.006, topEdge[1], topEdge[3])).toBeCloseTo(0);
    expect(quadraticPeak(0.994, bottomEdge[1], bottomEdge[3])).toBeCloseTo(1);
  });

  test('keeps every end point inside the box, so only the curves reach its edges', () => {
    const endPoints = path
      .split(/[MQ] /)
      .filter(Boolean)
      .map((segment) => segment.replace('Z', '').trim().split(' ').map(Number).slice(-2));

    expect(numbers.length).toBeGreaterThan(0);

    for (const [x, y] of endPoints) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(1);
    }
  });
});
