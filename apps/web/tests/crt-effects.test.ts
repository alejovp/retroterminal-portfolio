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

  test('removes the scanline unless the screen is on or booting', () => {
    expect(css).toMatch(
      /\[data-power\]:not\(\[data-power="on"\]\):not\(\[data-power="booting"\]\) \.scanline \{\s*display: none;\s*\}/,
    );
  });

  test('moves the scanline band across the whole screen', () => {
    const scanlineRule = css.match(/^\.scanline \{[^}]*\}/m)?.[0] ?? '';
    const scanlineKeyframes = css.match(/@keyframes scanline \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(scanlineRule).toContain('inset: 0;');
    expect(scanlineRule).toContain('transform: translateY(-100%);');
    expect(scanlineKeyframes).toContain('transform: translateY(-100%);');
    expect(scanlineKeyframes).toContain('transform: translateY(100px);');
  });

  test('pauses the scanline off screen for half of each 16 s cycle', () => {
    const scanlineKeyframes = css.match(/@keyframes scanline \{[\s\S]*?\n\}/)?.[0] ?? '';

    expect(css).toMatch(/\.scanline \{\s*animation: scanline 16s linear infinite;/);
    expect(scanlineKeyframes).toMatch(/50%,\s*100% \{\s*transform: translateY\(100px\);/);
  });

  test('draws the scanline as an 80px dark band with an 18% black shade', () => {
    const scanlineRule = css.match(/^\.scanline \{[^}]*\}/m)?.[0] ?? '';
    const bandRule = css.match(/^\.scanline::after \{[^}]*\}/m)?.[0] ?? '';

    expect(bandRule).toContain('height: 80px;');
    expect(bandRule).toContain('rgba(0, 0, 0, 0.18)');
    expect(bandRule).not.toContain('rgba(255, 176, 0');
    expect(scanlineRule).not.toMatch(/^\s*opacity:/m);
    expect(bandRule).not.toMatch(/^\s*opacity:/m);
  });

  test('darkens and softens the picture only inside the band, with faded edges', () => {
    const bandRule = css.match(/^\.scanline::after \{[^}]*\}/m)?.[0] ?? '';

    expect(bandRule).toContain('-webkit-backdrop-filter: brightness(0.85) blur(0.3px);');
    expect(bandRule).toContain('backdrop-filter: brightness(0.85) blur(0.3px);');
    expect(bandRule).toMatch(
      /mask-image: linear-gradient\(to bottom, transparent 0%, black 50%, transparent 100%\);/,
    );
  });
});
