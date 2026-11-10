import { ApiError } from '../../services/api-error';

export function errorLine(error: unknown): string {
    if (error instanceof ApiError) {
        return error.code === 'AUTH_CANCELLED' ? 'AUTH_CANCELLED.' : `ERR: ${error.code}`;
    }
    return 'ERR: UPSTREAM_ERROR';
}

export function isUnauthorized(error: unknown): boolean {
    return error instanceof ApiError && error.code === 'UNAUTHORIZED';
}
