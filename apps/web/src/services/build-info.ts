export type BuildInfo = {
  commit: string;
  builtOn: string | null;
  testCount: number | null;
};

function readText(value: unknown): string | null {
  if (typeof value !== 'string' || value === '') {
    return null;
  }

  return value;
}

function readCount(value: unknown): number | null {
  const text = readText(value);

  if (text === null) {
    return null;
  }

  const count = Number(text);

  if (!Number.isInteger(count) || count < 0) {
    return null;
  }

  return count;
}

export function readBuildInfo(env: Record<string, unknown>): BuildInfo {
  return {
    commit: readText(env.VITE_BUILD_COMMIT) ?? 'dev',
    builtOn: readText(env.VITE_BUILD_DATE),
    testCount: readCount(env.VITE_TEST_COUNT),
  };
}

export const buildInfo = readBuildInfo(import.meta.env);
