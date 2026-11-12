import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'src', 'index.css'), 'utf8');

const preloaded = [...html.matchAll(/<link[^>]*rel="preload"[^>]*>/g)]
  .map((m) => m[0])
  .filter((tag) => tag.includes('as="font"'));

const fontFaces = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]);

describe('font loading', () => {
  test('does not load fonts from Google Fonts', () => {
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
  });

  test('preloads the fonts used on first paint', () => {
    const hrefs = preloaded.map((tag) => tag.match(/href="([^"]+)"/)?.[1]);
    expect(hrefs).toContain('/fonts/vt323-latin-400-normal.woff2');
    expect(hrefs).toContain('/fonts/courier-prime-latin-400-normal.woff2');
    expect(hrefs).toContain('/fonts/courier-prime-latin-700-normal.woff2');
    for (const tag of preloaded) {
      expect(tag).toContain('type="font/woff2"');
      expect(tag).toContain('crossorigin');
    }
  });

  test('every preloaded and declared font file exists', () => {
    const urls = new Set([
      ...preloaded.map((tag) => tag.match(/href="([^"]+)"/)![1]),
      ...fontFaces.flatMap((f) => [...f.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1])),
    ]);
    expect(urls.size).toBeGreaterThan(0);
    for (const url of urls) {
      expect(existsSync(join(root, 'public', url))).toBe(true);
    }
  });

  test('declares both families with font-display: block', () => {
    const families = fontFaces.map((f) => f.match(/font-family:\s*"([^"]+)"/)?.[1]);
    expect(families).toContain('VT323');
    expect(families).toContain('Courier Prime');
    for (const face of fontFaces) {
      expect(face).toContain('font-display: block');
    }
  });

  test('theme fonts fall back to monospace', () => {
    expect(css).toMatch(/--font-terminal:\s*"VT323",\s*monospace/);
    expect(css).toMatch(/--font-prime:\s*"Courier Prime",\s*monospace/);
  });
});
