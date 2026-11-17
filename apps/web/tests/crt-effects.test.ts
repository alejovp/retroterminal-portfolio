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

  test('rolls the scanline only when motion is allowed', () => {
    const ungatedScanline = /^\.scanline \{[^}]*animation:/m;
    const gatedScanline =
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.scanline \{\s*animation: scanline/;

    expect(css).not.toMatch(ungatedScanline);
    expect(css).toMatch(gatedScanline);
  });

  test('moves the scanline band across the whole screen', () => {
    const scanlineRule = css.match(/^\.scanline \{[^}]*\}/m)?.[0] ?? '';
    const scanlineKeyframes = css.match(/@keyframes scanline \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(scanlineRule).toContain('inset: 0;');
    expect(scanlineRule).toContain('transform: translateY(-100%);');
    expect(scanlineKeyframes).toContain('transform: translateY(-100%);');
    expect(scanlineKeyframes).toContain('transform: translateY(100px);');
  });

  test('draws the scanline band at 6% amber without dimming it further', () => {
    const scanlineRule = css.match(/^\.scanline \{[^}]*\}/m)?.[0] ?? '';

    expect(scanlineRule).toContain('rgba(255, 176, 0, 0.06)');
    expect(scanlineRule).not.toMatch(/^\s*opacity:/m);
  });
});
