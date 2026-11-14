import { describe, expect, test } from 'bun:test';
import { splitIntoTwoRows } from './split-rows';

describe('splitIntoTwoRows', () => {
  test('gives the first row the extra item when odd', () => {
    expect(splitIntoTwoRows([1, 2, 3, 4, 5])).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
  });

  test('splits an even list in half', () => {
    expect(splitIntoTwoRows([1, 2, 3, 4])).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  test('returns two empty rows for an empty list', () => {
    expect(splitIntoTwoRows([])).toEqual([[], []]);
  });
});
