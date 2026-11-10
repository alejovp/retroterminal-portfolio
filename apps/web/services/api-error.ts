import type { ApiErrorCode } from '@portfolio/shared/limits';

export type ApiErrorKind = ApiErrorCode | 'AUTH_CANCELLED';

const API_CODES: ApiErrorKind[] = [
  'INVALID_INPUT',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
];

export class ApiError extends Error {
  code: ApiErrorKind;

  constructor(code: ApiErrorKind) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
  }
}

export async function readApiError(res: { json(): Promise<unknown> }): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error?: unknown } | null;
    const code = body?.error as ApiErrorKind;
    if (API_CODES.includes(code)) return new ApiError(code);
  } catch {
    return new ApiError('UPSTREAM_ERROR');
  }
  return new ApiError('UPSTREAM_ERROR');
}

export async function request<T extends { ok: boolean }>(call: () => Promise<T>): Promise<T> {
  let res: T;
  try {
    res = await call();
  } catch {
    throw new ApiError('UPSTREAM_ERROR');
  }
  if (!res.ok) throw await readApiError(res as unknown as { json(): Promise<unknown> });
  return res;
}

export function defaultBaseUrl(): string {
  return import.meta.env.VITE_API_URL || window.location.origin;
}
