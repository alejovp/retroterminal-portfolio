import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { countTests } from './count-tests';

describe('countTests', () => {
  const createdDirectories: string[] = [];

  function createTree(files: Record<string, string>) {
    const rootDirectory = mkdtempSync(path.join(tmpdir(), 'count-tests-'));
    createdDirectories.push(rootDirectory);

    for (const [relativePath, content] of Object.entries(files)) {
      const filePath = path.join(rootDirectory, relativePath);
      mkdirSync(path.dirname(filePath), { recursive: true });
      writeFileSync(filePath, content);
    }

    return rootDirectory;
  }

  afterEach(() => {
    for (const directory of createdDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test('counts each test call once and skips node_modules', () => {
    const rootDirectory = createTree({
      'apps/x/a.test.ts': [
        "test('a', () => {});",
        "it('b', () => {});",
        "test.each([1, 2])('c', () => {});",
      ].join('\n'),
      'apps/x/node_modules/y.test.ts': "test('ignored', () => {});",
    });

    expect(countTests(rootDirectory)).toBe(3);
  });

  test('counts only and skip forms in tsx files', () => {
    const rootDirectory = createTree({
      'packages/z/b.test.tsx': [
        "test.only('a', () => {});",
        "it.skip('b', () => {});",
        "expect(screen.getByText('c')).toBeTruthy();",
      ].join('\n'),
    });

    expect(countTests(rootDirectory)).toBe(2);
  });

  test('returns null when no test file is found', () => {
    const rootDirectory = createTree({ 'apps/x/readme.md': 'nothing' });

    expect(countTests(rootDirectory)).toBeNull();
  });
});
