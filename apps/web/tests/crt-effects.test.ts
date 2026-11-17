import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(import.meta.dir, '..', 'src', 'index.css'), 'utf8');

describe('CRT effects', () => {
  test('runs the screen flicker only when motion is allowed', () => {
    const ungatedFlicker = /^\.crt-flicker \{\s*animation:/m;
    const gatedFlicker =
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.crt-flicker \{\s*animation: flicker/;

    expect(css).not.toMatch(ungatedFlicker);
    expect(css).toMatch(gatedFlicker);
  });
});
