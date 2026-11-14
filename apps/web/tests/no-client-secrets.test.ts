import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const webRoot = join(import.meta.dir, '..');

function walk(dir: string, skip: (name: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (skip(name)) {
      continue;
    }
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...walk(full, skip));
    } else {
      out.push(full);
    }
  }
  return out;
}

const tmpDir = mkdtempSync(join(tmpdir(), 'web-build-'));
let buildExitCode = -1;

beforeAll(() => {
  buildExitCode = Bun.spawnSync(
    ['bun', '--bun', 'vite', 'build', '--outDir', tmpDir, '--emptyOutDir'],
    { cwd: webRoot },
  ).exitCode;
}, 120000);

afterAll(() => rmSync(tmpDir, { recursive: true, force: true }));

function readEntryAndOtherChunks() {
  const html = readFileSync(join(tmpDir, 'index.html'), 'utf8');
  const entry = html.match(/<script type="module"[^>]*src="\/?([^"]+)"/)?.[1];

  if (!entry) {
    throw new Error('index.html has no module entry script');
  }

  const entryCode = readFileSync(join(tmpDir, entry), 'utf8');
  const otherChunks = walk(tmpDir, () => false)
    .filter((file) => file.endsWith('.js') && !file.endsWith(entry))
    .map((file) => readFileSync(file, 'utf8'));

  return { entryCode, otherChunks };
}

describe('no client secrets', () => {
  test('production bundle contains no secrets', () => {
    expect(buildExitCode).toBe(0);
    const files = walk(tmpDir, () => false);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file).toString('latin1');
      expect(content).not.toContain('LLM_API_KEY');
      expect(content).not.toContain('Placeholder knowledge: replace this file');
      expect(content).not.toContain('DATABASE_URL');
      expect(content).not.toContain('ADMIN_SETUP_TOKEN');
      expect(content).not.toContain('ADMIN_PASSWORD_HASH');
      expect(content).not.toContain('simplewebauthn');
    }
  });

  test.each([
    ['the admin panel', 'RESTRICTED_AREA'],
    ['the 3D scene', 'WebGLRenderer'],
  ])('%s is a separate chunk from the entry', (_name, marker) => {
    expect(buildExitCode).toBe(0);

    const { entryCode, otherChunks } = readEntryAndOtherChunks();

    expect(entryCode).not.toContain(marker);
    expect(otherChunks.some((chunkCode) => chunkCode.includes(marker))).toBe(true);
  });
});
