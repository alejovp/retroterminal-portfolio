export interface DriveActivity {
  flash: () => void;
  isBusy: () => boolean;
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
}

export function createDriveActivity(readMs: number): DriveActivity {
  const listeners = new Set<() => void>();
  let busy = false;
  let readTimer: ReturnType<typeof setTimeout> | null = null;

  const setBusy = (nextBusy: boolean) => {
    if (busy === nextBusy) {
      return;
    }

    busy = nextBusy;

    for (const listener of listeners) {
      listener();
    }
  };

  const cancelRead = () => {
    if (readTimer === null) {
      return;
    }

    clearTimeout(readTimer);
    readTimer = null;
  };

  return {
    flash: () => {
      cancelRead();
      setBusy(true);
      readTimer = setTimeout(() => {
        readTimer = null;
        setBusy(false);
      }, readMs);
    },
    isBusy: () => busy,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    dispose: cancelRead,
  };
}
