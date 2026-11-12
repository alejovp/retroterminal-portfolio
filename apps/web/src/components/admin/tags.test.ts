import { describe, expect, test } from 'bun:test';
import { formatTags, parseTags } from './tags';

describe('tags', () => {
  test('keeps spaces inside multi-word tags', () => {
    expect(parseTags('React Native, Three.js')).toEqual(['React Native', 'Three.js']);
  });

  test('trims tags and drops empty entries', () => {
    expect(parseTags('  React ,, , TypeScript  ,')).toEqual(['React', 'TypeScript']);
  });

  test('returns no tags for blank text', () => {
    expect(parseTags('   ')).toEqual([]);
  });

  test('formats tags for editing', () => {
    expect(formatTags(['React Native', 'Three.js'])).toBe('React Native, Three.js');
  });
});
