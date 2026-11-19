import { afterEach, describe, expect, mock, test } from 'bun:test';
import { createDriveActivity } from './drive-activity';

const readMs = 20;

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('createDriveActivity', () => {
  let dispose = () => {};

  afterEach(() => {
    dispose();
  });

  test('is idle until a read starts, busy for the read, then idle again', async () => {
    const activity = createDriveActivity(readMs);
    dispose = activity.dispose;

    expect(activity.isBusy()).toBe(false);

    activity.flash();

    expect(activity.isBusy()).toBe(true);

    await wait(readMs + 15);

    expect(activity.isBusy()).toBe(false);
  });

  test('tells subscribers when the light turns on and off, and stops after unsubscribing', async () => {
    const activity = createDriveActivity(readMs);
    const listener = mock(() => {});
    const unsubscribe = activity.subscribe(listener);
    dispose = activity.dispose;

    activity.flash();

    expect(listener).toHaveBeenCalledTimes(1);

    await wait(readMs + 15);

    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    activity.flash();

    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('restarts the read time when a new read starts during one', async () => {
    const activity = createDriveActivity(readMs);
    dispose = activity.dispose;

    activity.flash();
    await wait(readMs / 2);
    activity.flash();
    await wait(readMs / 2 + 5);

    expect(activity.isBusy()).toBe(true);

    await wait(readMs);

    expect(activity.isBusy()).toBe(false);
  });

  test('cancels a running read when disposed', async () => {
    const activity = createDriveActivity(readMs);
    const listener = mock(() => {});
    activity.subscribe(listener);

    activity.flash();
    activity.dispose();
    await wait(readMs + 15);

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
