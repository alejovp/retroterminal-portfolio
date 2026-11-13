import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

export const SESSION_MAX_AGE_SECONDS = 7 * 86_400;

export function cookieSecure(origin: string): boolean {
  return new URL(origin).protocol === 'https:';
}

export function sessionCookieName(origin: string): '__Host-session' | 'session' {
  return cookieSecure(origin) ? '__Host-session' : 'session';
}

export function readSessionCookie(c: Context, siteOrigin: string): string | undefined {
  const origin = new URL(siteOrigin).origin;

  return getCookie(c, sessionCookieName(origin));
}

export function setSessionCookie(c: Context, siteOrigin: string, token: string): void {
  const origin = new URL(siteOrigin).origin;

  setCookie(c, sessionCookieName(origin), token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: cookieSecure(origin),
  });
}

export function deleteSessionCookie(c: Context, siteOrigin: string): void {
  const origin = new URL(siteOrigin).origin;

  deleteCookie(c, sessionCookieName(origin), { path: '/', secure: cookieSecure(origin) });
}
