export const TYPEWRITER_BASE_CHARS_PER_SECOND = 50;
export const TYPEWRITER_CATCH_UP_MS = 2000;

export type TypewriterProgress = { position: number; charsPerSecond: number };

export const TYPEWRITER_START: TypewriterProgress = {
  position: 0,
  charsPerSecond: TYPEWRITER_BASE_CHARS_PER_SECOND,
};

export function advanceTypewriter(
  progress: TypewriterProgress,
  receivedLength: number,
  elapsedMs: number,
): TypewriterProgress {
  const backlog = receivedLength - progress.position;

  if (backlog <= 0) {
    return { position: progress.position, charsPerSecond: TYPEWRITER_BASE_CHARS_PER_SECOND };
  }

  if (elapsedMs <= 0) {
    return progress;
  }

  const catchUpRate = (backlog * 1000) / TYPEWRITER_CATCH_UP_MS;
  const charsPerSecond = Math.max(
    progress.charsPerSecond,
    TYPEWRITER_BASE_CHARS_PER_SECOND,
    catchUpRate,
  );
  const position = Math.min(
    receivedLength,
    progress.position + (charsPerSecond * elapsedMs) / 1000,
  );

  if (position === receivedLength) {
    return { position, charsPerSecond: TYPEWRITER_BASE_CHARS_PER_SECOND };
  }

  return { position, charsPerSecond };
}

export function sliceWholeCharacters(text: string, length: number): string {
  const lastCodeUnit = text.charCodeAt(length - 1);

  if (length < text.length && lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    return text.slice(0, length - 1);
  }

  return text.slice(0, length);
}

export function revealTargetLength(text: string, complete: boolean): number {
  const lastCodeUnit = text.charCodeAt(text.length - 1);

  if (!complete && lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    return text.length - 1;
  }

  return text.length;
}

export function typedLength(progress: TypewriterProgress): number {
  return Math.floor(progress.position);
}
