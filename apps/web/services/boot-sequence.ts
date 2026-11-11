export type BootPhase = 'init' | 'skills' | 'ready';

export const SKILLS_AFTER_MS = 400;
export const READY_AFTER_HEALTH_MS = 2500;

const ORDER: BootPhase[] = ['init', 'skills', 'ready'];

export type BootInput = {
  healthAt: number | null;
  mountedAt: number;
  now: number;
};

export function visibleLines(phase: BootPhase): number {
  return ORDER.indexOf(phase) + 1;
}

export function bootPhase({ healthAt, mountedAt, now }: BootInput): BootPhase {
  if (healthAt === null) {
    return now - mountedAt >= SKILLS_AFTER_MS ? 'skills' : 'init';
  }
  return now - healthAt >= READY_AFTER_HEALTH_MS ? 'ready' : 'skills';
}

export function nextBootStepAt(input: BootInput): number | null {
  const phase = bootPhase(input);
  if (phase === 'init') {
    return input.mountedAt + SKILLS_AFTER_MS;
  }
  if (phase === 'skills' && input.healthAt !== null) {
    return input.healthAt + READY_AFTER_HEALTH_MS;
  }
  return null;
}
