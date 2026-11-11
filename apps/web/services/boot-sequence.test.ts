import { describe, expect, test } from 'bun:test';
import {
  READY_AFTER_HEALTH_MS,
  SKILLS_AFTER_MS,
  createBootSequence,
  visibleLines,
} from './boot-sequence';

function harness() {
  const timers: { fn: () => void; ms: number }[] = [];
  let resolveWake: () => void = () => {};
  let rejectWake: () => void = () => {};
  let wakeCalls = 0;
  const wake = () => {
    wakeCalls += 1;
    return new Promise<void>((resolve, reject) => {
      resolveWake = resolve;
      rejectWake = () => reject(new Error('down'));
    });
  };
  const boot = createBootSequence(wake, (fn, ms) => timers.push({ fn, ms }));
  const run = (ms: number) => {
    for (const timer of timers.filter((t) => t.ms === ms)) {
      timer.fn();
    }
  };
  return {
    boot,
    timers,
    run,
    resolveWake: () => resolveWake(),
    rejectWake: () => rejectWake(),
    wakeCalls: () => wakeCalls,
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('boot sequence', () => {
  test('starts on the first line', () => {
    const { boot } = harness();
    expect(boot.get()).toBe('init');
    expect(visibleLines(boot.get())).toBe(1);
  });

  test('shows the second line while the health check is still running', () => {
    const { boot, run } = harness();
    boot.start();
    run(SKILLS_AFTER_MS);
    expect(boot.get()).toBe('skills');
    expect(visibleLines(boot.get())).toBe(2);
  });

  test('reaches the last line a few seconds after the health check answers', async () => {
    const { boot, run, resolveWake, timers } = harness();
    boot.start();
    run(SKILLS_AFTER_MS);
    expect(timers.some((t) => t.ms === READY_AFTER_HEALTH_MS)).toBe(false);
    resolveWake();
    await flush();
    expect(boot.get()).toBe('skills');
    run(READY_AFTER_HEALTH_MS);
    expect(boot.get()).toBe('ready');
    expect(visibleLines(boot.get())).toBe(3);
  });

  test('a failed health check still completes the sequence', async () => {
    const { boot, run, rejectWake } = harness();
    boot.start();
    rejectWake();
    await flush();
    run(SKILLS_AFTER_MS);
    run(READY_AFTER_HEALTH_MS);
    expect(boot.get()).toBe('ready');
  });

  test('never goes back to the second line once ready', async () => {
    const { boot, run, resolveWake } = harness();
    boot.start();
    resolveWake();
    await flush();
    run(READY_AFTER_HEALTH_MS);
    run(SKILLS_AFTER_MS);
    expect(boot.get()).toBe('ready');
  });

  test('runs the health check only once', () => {
    const { boot, wakeCalls } = harness();
    boot.start();
    boot.start();
    expect(wakeCalls()).toBe(1);
  });

  test('notifies subscribers on each step', async () => {
    const { boot, run, resolveWake } = harness();
    const seen: string[] = [];
    boot.subscribe(() => seen.push(boot.get()));
    boot.start();
    run(SKILLS_AFTER_MS);
    resolveWake();
    await flush();
    run(READY_AFTER_HEALTH_MS);
    expect(seen).toEqual(['skills', 'ready']);
  });
});
