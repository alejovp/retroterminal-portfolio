import { describe, expect, test } from 'bun:test';
import { ApiError } from '../../services/api-error';
import { errorLine, isUnauthorized, loginErrorLine } from './error-line';

describe('errorLine', () => {
  test('formats API errors as ERR lines', () => {
    expect(errorLine(new ApiError('UNAUTHORIZED'))).toBe('ERR: UNAUTHORIZED');
    expect(errorLine(new ApiError('RATE_LIMITED'))).toBe('ERR: RATE_LIMITED');
  });

  test('unknown errors become UPSTREAM_ERROR', () => {
    expect(errorLine(new Error('boom'))).toBe('ERR: UPSTREAM_ERROR');
  });
});

describe('loginErrorLine', () => {
  test('maps login outcomes to terminal messages', () => {
    expect(loginErrorLine(new ApiError('UNAUTHORIZED'))).toBe('ACCESS_DENIED.');
    expect(loginErrorLine(new ApiError('NOT_FOUND'))).toBe('LOGIN_DISABLED.');
    expect(loginErrorLine(new ApiError('RATE_LIMITED'))).toBe('ERR: RATE_LIMITED');
    expect(loginErrorLine(new ApiError('INVALID_INPUT'))).toBe('ERR: INVALID_INPUT');
    expect(loginErrorLine(new Error('boom'))).toBe('ERR: UPSTREAM_ERROR');
  });
});

describe('isUnauthorized', () => {
  test('is true only for UNAUTHORIZED API errors', () => {
    expect(isUnauthorized(new ApiError('UNAUTHORIZED'))).toBe(true);
    expect(isUnauthorized(new ApiError('FORBIDDEN'))).toBe(false);
  });
});
