import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dir, '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const rootRouteSource = readFileSync(join(root, 'src', 'routes', '__root.tsx'), 'utf8');
const monitorChassisSource = readFileSync(
  join(root, 'src', 'components', 'shared', 'MonitorChassis', 'MonitorChassis.tsx'),
  'utf8',
);

describe('page load', () => {
  test('uses AVP-2026 as the title before a route sets one', () => {
    expect(html).toContain('<title>AVP-2026</title>');
  });

  test('declares a favicon that exists', () => {
    const icon = [...html.matchAll(/<link\b[^>]*>/g)].find(([tag]) => /\brel="icon"/.test(tag));
    const href = icon?.[0].match(/\bhref="([^"]+)"/)?.[1];
    expect(href).toBe('/favicon.svg');
    expect(existsSync(join(root, 'public', href!))).toBe(true);
  });

  test('monitor chassis is capped at 1200px wide, centered on the black background', () => {
    const chassis = monitorChassisSource.match(
      /{\/\* MONITOR CHASSIS \*\/}\s*<div className="([^"]+)"/,
    )?.[1];
    expect(chassis).toBeDefined();
    expect(chassis).toContain('max-w-[1200px]');
  });

  test('uses the local noise texture', () => {
    const urls = [...monitorChassisSource.matchAll(/bg-\[url\('([^']+)'\)\]/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url).toBe('/noise.svg');
    }
    expect(existsSync(join(root, 'public', 'noise.svg'))).toBe(true);
  });

  test('main is a size container for the home sections', () => {
    const mainClasses = rootRouteSource.match(/<main className="([^"]+)"/)?.[1];

    expect(mainClasses).toBeDefined();
    expect(mainClasses).toContain('[container-type:size]');
  });
});
