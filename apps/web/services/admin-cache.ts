import type { QueryClient } from '@tanstack/react-query';
import type { AboutData, SessionState } from '@portfolio/shared/content-types';
import { errorLine, isUnauthorized } from '../components/admin/error-line';
import { queryKeys } from './queries';

export function markLoggedIn(qc: QueryClient): void {
  qc.setQueryData<SessionState>(queryKeys.session, { authenticated: true });
}

export function markLoggedOut(qc: QueryClient): void {
  qc.setQueryData<SessionState>(queryKeys.session, { authenticated: false });
}

export function afterProjectWrite(qc: QueryClient): Promise<void> {
  return qc.invalidateQueries({ queryKey: queryKeys.projects });
}

export function afterAboutSave(qc: QueryClient, data: AboutData): void {
  qc.setQueryData<AboutData | null>(queryKeys.about, data);
}

export function handleAdminError(qc: QueryClient, error: unknown): string {
  if (isUnauthorized(error)) {
    markLoggedOut(qc);
    return '';
  }
  return errorLine(error);
}
