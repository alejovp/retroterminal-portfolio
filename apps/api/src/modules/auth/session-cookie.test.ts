import { describe, expect, test } from 'bun:test';
import { cookieSecure, sessionCookieName } from './session-cookie';

describe('cookies', () => {
  test('uses the __Host- prefix only on https origins', () => {
    expect(sessionCookieName('https://a.dev')).toBe('__Host-session');
    expect(sessionCookieName('http://localhost:3000')).toBe('session');
  });

  test('cookieSecure follows the origin protocol', () => {
    expect(cookieSecure('https://a.dev')).toBe(true);
    expect(cookieSecure('http://localhost:3000')).toBe(false);
  });
});
