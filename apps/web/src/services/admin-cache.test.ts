import { describe, expect, test } from 'bun:test';
import { QueryClient } from '@tanstack/react-query';
import type { Project } from '@portfolio/shared/content-types';
import { ApiError } from './api-error';
import { queryKeys } from './queries';
import {
  adminLoadErrorLine,
  afterAboutSave,
  canSaveAbout,
  afterProjectWrite,
  handleAdminError,
  markLoggedIn,
  markLoggedOut,
} from './admin-cache';

const project = (id: string): Project => ({
  id,
  title: id,
  description: 'd',
  tags: [],
  link: null,
  siteLink: null,
  year: '2026',
  sortOrder: 0,
});

describe('admin cache helpers', () => {
  test('login and logout set the session', () => {
    const qc = new QueryClient();
    markLoggedIn(qc);
    expect(qc.getQueryData(queryKeys.session)).toEqual({ authenticated: true });
    markLoggedOut(qc);
    expect(qc.getQueryData(queryKeys.session)).toEqual({ authenticated: false });
  });

  test('a project write refreshes the shared project list', async () => {
    const qc = new QueryClient();
    let server = [project('a'), project('b')];
    await qc.fetchQuery({ queryKey: queryKeys.projects, queryFn: async () => server });
    expect(qc.getQueryData<Project[]>(queryKeys.projects)).toHaveLength(2);
    server = [project('a')];
    qc.getQueryCache()
      .find({ queryKey: queryKeys.projects })!
      .setOptions({
        queryKey: queryKeys.projects,
        queryFn: async () => server,
      });
    await afterProjectWrite(qc);
    await qc.refetchQueries({ queryKey: queryKeys.projects });
    expect(qc.getQueryData<Project[]>(queryKeys.projects)?.map((p) => p.id)).toEqual(['a']);
    expect(qc.getQueryState(queryKeys.projects)?.isInvalidated).toBe(false);
  });

  test('a project write marks the list stale', async () => {
    const qc = new QueryClient();
    qc.setQueryData(queryKeys.projects, [project('a')]);
    await afterProjectWrite(qc);
    expect(qc.getQueryState(queryKeys.projects)?.isInvalidated).toBe(true);
  });

  test('saving About writes the response into the cache', async () => {
    const qc = new QueryClient();
    const about = { bio: ['New'], skills: ['TS'] };
    await afterAboutSave(qc, about);
    expect(qc.getQueryData(queryKeys.about)).toEqual(about);
  });

  test('an About fetch still in flight cannot overwrite a fresh save', async () => {
    const qc = new QueryClient();
    let finish: (value: { bio: string[]; skills: string[] }) => void = () => {};
    const inFlight = qc
      .fetchQuery({
        queryKey: queryKeys.about,
        queryFn: () =>
          new Promise<{ bio: string[]; skills: string[] }>((resolve) => {
            finish = resolve;
          }),
      })
      .catch(() => undefined);
    const saved = { bio: ['New'], skills: ['TS'] };
    await afterAboutSave(qc, saved);
    finish({ bio: ['Old'], skills: ['JS'] });
    await inFlight;
    expect(qc.getQueryData(queryKeys.about)).toEqual(saved);
  });

  test('an unauthorized error logs out and shows no line', () => {
    const qc = new QueryClient();
    markLoggedIn(qc);
    expect(handleAdminError(qc, new ApiError('UNAUTHORIZED'))).toBe('');
    expect(qc.getQueryData(queryKeys.session)).toEqual({ authenticated: false });
  });

  test('a failed editor load shows its error line', () => {
    expect(adminLoadErrorLine({ isError: false, error: null })).toBe('');
    expect(adminLoadErrorLine({ isError: true, error: new ApiError('UPSTREAM_ERROR') })).toBe(
      'ERR: UPSTREAM_ERROR',
    );
  });

  test('an unauthorized editor load shows no error line', () => {
    expect(adminLoadErrorLine({ isError: true, error: new ApiError('UNAUTHORIZED') })).toBe('');
  });

  test('About can only be saved once its current content has loaded', () => {
    expect(canSaveAbout({ data: undefined })).toBe(false);
    expect(canSaveAbout({ data: null })).toBe(true);
    expect(canSaveAbout({ data: { bio: [], skills: [] } })).toBe(true);
  });

  test('other errors show their line and keep the session', () => {
    const qc = new QueryClient();
    markLoggedIn(qc);
    expect(handleAdminError(qc, new ApiError('RATE_LIMITED'))).toBe('ERR: RATE_LIMITED');
    expect(qc.getQueryData(queryKeys.session)).toEqual({ authenticated: true });
  });
});
