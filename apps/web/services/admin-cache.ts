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

export async function afterAboutSave(qc: QueryClient, data: AboutData): Promise<void> {
  await qc.cancelQueries({ queryKey: queryKeys.about });
  qc.setQueryData<AboutData | null>(queryKeys.about, data);
}

export function adminLoadErrorLine(
  qc: QueryClient,
  query: { isError: boolean; error: unknown },
): string {
  return query.isError ? handleAdminError(qc, query.error) : '';
}

export function canSaveAbout(query: { data: AboutData | null | undefined }): boolean {
  return query.data !== undefined;
}

export function handleAdminError(qc: QueryClient, error: unknown): string {
  if (isUnauthorized(error)) {
    markLoggedOut(qc);
    return '';
  }
  return errorLine(error);
}
