import { ApiError } from '../../services/api-error';

export function errorLine(error: unknown): string {
  if (error instanceof ApiError) {
    return `ERR: ${error.code}`;
  }
  return 'ERR: UPSTREAM_ERROR';
}

export function loginErrorLine(error: unknown): string {
  if (error instanceof ApiError && error.code === 'UNAUTHORIZED') {
    return 'ACCESS_DENIED.';
  }
  if (error instanceof ApiError && error.code === 'NOT_FOUND') {
    return 'LOGIN_DISABLED.';
  }
  return errorLine(error);
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'UNAUTHORIZED';
}
