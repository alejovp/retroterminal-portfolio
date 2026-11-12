export const MAX_TURNS = 10;
export const MAX_MESSAGES = 20;
export const MAX_USER_CHARS = 500;
export const MAX_ASSISTANT_CHARS = 2000;

export const CHAT_ERROR_CODES = ['INVALID_INPUT', 'RATE_LIMITED', 'UPSTREAM_ERROR'] as const;

export const API_ERROR_CODES = [
  ...CHAT_ERROR_CODES,
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
] as const;

export type ChatErrorCode = (typeof CHAT_ERROR_CODES)[number];

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorBody = { error: ApiErrorCode };

export const STREAM_HEARTBEAT = '\u0000';
