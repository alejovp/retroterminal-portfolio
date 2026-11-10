export const MAX_TURNS = 10;
export const MAX_MESSAGES = 20;
export const MAX_USER_CHARS = 500;
export const MAX_ASSISTANT_CHARS = 2000;

export type ChatErrorCode = 'INVALID_INPUT' | 'RATE_LIMITED' | 'UPSTREAM_ERROR';

export type ApiErrorCode = ChatErrorCode | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT';

export type ApiErrorBody = { error: ApiErrorCode };
