import { wakeApi } from './content';

export type BootPhase = 'init' | 'skills' | 'ready';

export const SKILLS_AFTER_MS = 400;
export const READY_AFTER_HEALTH_MS = 2500;

const ORDER: BootPhase[] = ['init', 'skills', 'ready'];

export function visibleLines(phase: BootPhase): number {
  return ORDER.indexOf(phase) + 1;
}

export type BootSequence = {
  get(): BootPhase;
  start(): void;
  subscribe(listener: () => void): () => void;
};

export function createBootSequence(
  wake: () => Promise<void>,
  schedule: (fn: () => void, ms: number) => void = (fn, ms) => {
    setTimeout(fn, ms);
  },
): BootSequence {
  let phase: BootPhase = 'init';
  let started = false;
  const listeners = new Set<() => void>();

  const advance = (next: BootPhase) => {
    if (ORDER.indexOf(next) <= ORDER.indexOf(phase)) {
      return;
    }
    phase = next;
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    get: () => phase,
    start() {
      if (started) {
        return;
      }
      started = true;
      schedule(() => advance('skills'), SKILLS_AFTER_MS);
      const done = () => schedule(() => advance('ready'), READY_AFTER_HEALTH_MS);
      wake().then(done, done);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const bootSequence = createBootSequence(wakeApi);
