import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const testFilePattern = /\.test\.tsx?$/;
const skippedDirectories = new Set(['node_modules', 'dist', 'storybook-static']);
const searchedFolders = ['apps', 'packages'];
const testCallPattern = /(?<![\w.])(?:test|it)(?:\.each\([^)]*\)|\.(?:only|skip|todo))?\s*\(/g;

function findTestFiles(folderPath: string): string[] {
  let relativePaths: string[];

  try {
    relativePaths = readdirSync(folderPath, { recursive: true, encoding: 'utf8' });
  } catch {
    return [];
  }

  return relativePaths
    .filter((relativePath) => testFilePattern.test(relativePath))
    .filter(
      (relativePath) => !relativePath.split(path.sep).some((part) => skippedDirectories.has(part)),
    )
    .map((relativePath) => path.join(folderPath, relativePath));
}

export function countTests(rootDirectory: string): number | null {
  const testFiles = searchedFolders.flatMap((folder) =>
    findTestFiles(path.join(rootDirectory, folder)),
  );

  if (testFiles.length === 0) {
    return null;
  }

  let total = 0;

  for (const testFile of testFiles) {
    const matches = readFileSync(testFile, 'utf8').match(testCallPattern);
    total += matches?.length ?? 0;
  }

  return total;
}
