import { ApiError } from './api-error';

export type LoadStatus = 'loading' | 'waking' | 'offline';

export async function loadWithStatus<T>(
  load: () => Promise<T>,
  onStatus: (status: LoadStatus) => void,
  opts: { wakeAfterMs?: number; timeoutMs?: number } = {},
): Promise<T | undefined> {
  const wakeAfterMs = opts.wakeAfterMs ?? 800;
  const timeoutMs = opts.timeoutMs ?? 90_000;
  let settled = false;
  let wakeTimer: ReturnType<typeof setTimeout> | undefined;
  let timeoutTimer: ReturnType<typeof setTimeout> | undefined;

  const finish = () => {
    settled = true;
    clearTimeout(wakeTimer);
    clearTimeout(timeoutTimer);
  };

  return new Promise<T | undefined>((resolve) => {
    wakeTimer = setTimeout(() => {
      if (!settled) onStatus('waking');
    }, wakeAfterMs);

    timeoutTimer = setTimeout(() => {
      if (settled) return;
      finish();
      onStatus('offline');
      resolve(undefined);
    }, timeoutMs);

    load().then(
      (value) => {
        if (settled) return;
        finish();
        resolve(value);
      },
      (error) => {
        if (settled) return;
        finish();
        if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) onStatus('offline');
        resolve(undefined);
      },
    );
  });
}
