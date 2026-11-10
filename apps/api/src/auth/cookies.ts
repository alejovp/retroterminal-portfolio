export function cookieSecure(origin: string): boolean {
  return new URL(origin).protocol === 'https:';
}

export function sessionCookieName(origin: string): '__Host-session' | 'session' {
  return cookieSecure(origin) ? '__Host-session' : 'session';
}
