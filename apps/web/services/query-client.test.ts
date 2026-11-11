import { describe, expect, test } from 'bun:test';
import type { DefaultError } from '@tanstack/react-query';
import { ApiError } from './api-error';
import { createQueryClient, retryDelay, shouldRetry, withTimeout } from './query-client';

const registeredErrorCode: ApiError['code'] = ({} as DefaultError).code;
void registeredErrorCode;

describe('shouldRetry', () => {
  test('retries an upstream error at most twice', () => {
    const error = new ApiError('UPSTREAM_ERROR');
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });

  test('never retries client errors or unknown errors', () => {
    for (const code of ['NOT_FOUND', 'UNAUTHORIZED', 'INVALID_INPUT', 'RATE_LIMITED'] as const) {
      expect(shouldRetry(0, new ApiError(code))).toBe(false);
    }
    expect(shouldRetry(0, new Error('boom'))).toBe(false);
  });
});

describe('retryDelay', () => {
  test('doubles from one second and caps at ten seconds', () => {
    expect(retryDelay(0)).toBe(1000);
    expect(retryDelay(1)).toBe(2000);
    expect(retryDelay(3)).toBe(8000);
    expect(retryDelay(10)).toBe(10000);
  });
});

describe('createQueryClient', () => {
  test('uses the shared defaults', () => {
    const queries = createQueryClient().getDefaultOptions().queries!;
    expect(queries.staleTime).toBe(300000);
    expect(queries.refetchOnWindowFocus).toBe(false);
    expect(queries.networkMode).toBe('always');
    expect(queries.retry).toBe(shouldRetry);
    expect(queries.retryDelay).toBe(retryDelay);
  });
});

describe('withTimeout', () => {
  test('aborts after the timeout', async () => {
    const signal = withTimeout(new AbortController().signal, 20);
    expect(signal.aborted).toBe(false);
    await Bun.sleep(40);
    expect(signal.aborted).toBe(true);
  });

  test('aborts when the parent aborts', () => {
    const parent = new AbortController();
    const signal = withTimeout(parent.signal, 60_000);
    parent.abort();
    expect(signal.aborted).toBe(true);
  });
});
