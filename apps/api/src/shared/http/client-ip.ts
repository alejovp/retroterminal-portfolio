import type { Context } from 'hono';
import { getConnInfo } from 'hono/bun';

const UNKNOWN_IP = 'unknown';

export function clientIp(c: Context): string {
  const forwardedFor = c.req.header('x-forwarded-for');

  if (forwardedFor) {
    const lastHop = forwardedFor.split(',').pop()!.trim();

    return lastHop || UNKNOWN_IP;
  }

  try {
    return getConnInfo(c).remote.address ?? UNKNOWN_IP;
  } catch {
    return UNKNOWN_IP;
  }
}
