import { describe, expect, test } from 'bun:test';
import { archiveStatus } from './archive-status';

const base = { isPending: false, isError: false, isEmpty: false, hasData: false, pendingForMs: 0 };

describe('archiveStatus', () => {
  test('shows nothing during a short wait', () => {
    expect(archiveStatus({ ...base, isPending: true, pendingForMs: 799 })).toBe('none');
  });

  test('shows the waking-up message from 800 ms', () => {
    expect(archiveStatus({ ...base, isPending: true, pendingForMs: 800 })).toBe('waking');
  });

  test('shows offline on error even while pending', () => {
    expect(archiveStatus({ ...base, isError: true })).toBe('offline');
    expect(archiveStatus({ ...base, isError: true, isPending: true, pendingForMs: 5000 })).toBe(
      'offline',
    );
  });

  test('keeps cached content visible when a background refetch fails', () => {
    expect(archiveStatus({ ...base, isError: true, hasData: true })).toBe('none');
  });

  test('shows empty for settled empty data', () => {
    expect(archiveStatus({ ...base, isEmpty: true })).toBe('empty');
  });

  test('shows nothing when data is loaded', () => {
    expect(archiveStatus(base)).toBe('none');
  });
});
