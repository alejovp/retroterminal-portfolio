import { describe, expect, test } from 'bun:test';
import { ApiError } from './api-error';
import { loadWithStatus } from './load-state';

const opts = { wakeAfterMs: 20, timeoutMs: 80 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const delayed = <T>(ms: number, value: T) => new Promise<T>((r) => setTimeout(() => r(value), ms));

describe('loadWithStatus', () => {
  test('fast resolution never emits waking', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(() => delayed(2, 'ok'), (s) => seen.push(s), opts);
    await sleep(40);
    expect(result).toBe('ok');
    expect(seen).toEqual([]);
  });

  test('slow resolution emits waking once', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(() => delayed(40, 'ok'), (s) => seen.push(s), opts);
    await sleep(100);
    expect(result).toBe('ok');
    expect(seen).toEqual(['waking']);
  });

  test('rejection emits offline once', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(
      () => Promise.reject(new ApiError('UPSTREAM_ERROR')),
      (s) => seen.push(s),
      opts,
    );
    await sleep(100);
    expect(result).toBeUndefined();
    expect(seen).toEqual(['offline']);
  });

  test('never resolving goes offline at the timeout', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(() => new Promise(() => {}), (s) => seen.push(s), opts);
    expect(result).toBeUndefined();
    expect(seen).toEqual(['waking', 'offline']);
  });

  test('late resolution after timeout is ignored', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(() => delayed(120, 'late'), (s) => seen.push(s), opts);
    await sleep(100);
    expect(result).toBeUndefined();
    expect(seen).toEqual(['waking', 'offline']);
  });

  test('late rejection after timeout does not emit a second offline', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(
      () => new Promise<string>((_, rej) => setTimeout(() => rej(new Error('x')), 120)),
      (s) => seen.push(s),
      opts,
    );
    await sleep(100);
    expect(result).toBeUndefined();
    expect(seen).toEqual(['waking', 'offline']);
  });

  test('NOT_FOUND resolves undefined without offline', async () => {
    const seen: string[] = [];
    const result = await loadWithStatus(
      () => Promise.reject(new ApiError('NOT_FOUND')),
      (s) => seen.push(s),
      opts,
    );
    await sleep(100);
    expect(result).toBeUndefined();
    expect(seen).toEqual([]);
  });
});
