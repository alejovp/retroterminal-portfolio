import { describe, expect, test } from 'bun:test';

import { readBuildInfo } from './build-info';

describe('readBuildInfo', () => {
  test('reads the baked values', () => {
    expect(
      readBuildInfo({
        VITE_BUILD_COMMIT: 'a5981fc',
        VITE_BUILD_DATE: '2026-11-16',
        VITE_TEST_COUNT: '412',
      }),
    ).toEqual({ commit: 'a5981fc', builtOn: '2026-11-16', testCount: 412 });
  });

  test('falls back when nothing was baked', () => {
    expect(readBuildInfo({})).toEqual({ commit: 'dev', builtOn: null, testCount: null });
  });

  test('ignores a test count that is not a number', () => {
    expect(readBuildInfo({ VITE_TEST_COUNT: 'abc' }).testCount).toBeNull();
  });

  test('ignores an empty test count', () => {
    expect(readBuildInfo({ VITE_TEST_COUNT: '' }).testCount).toBeNull();
  });
});
