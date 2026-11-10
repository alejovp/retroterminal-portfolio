import { describe, expect, test } from 'bun:test';
import { hashAdminPassword } from './hash-password';

describe('hashAdminPassword', () => {
  test('rejects passwords shorter than 12 characters', async () => {
    await expect(hashAdminPassword('x'.repeat(11))).rejects.toThrow('12');
    await expect(hashAdminPassword('')).rejects.toThrow();
  });

  test('returns an argon2id hash that verifies the password', async () => {
    const password = 'correct horse battery';
    const hash = await hashAdminPassword(password);
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain(password);
    expect(await Bun.password.verify(password, hash)).toBe(true);
    expect(await Bun.password.verify('wrong password', hash)).toBe(false);
  });

  test('accepts exactly 12 characters', async () => {
    const hash = await hashAdminPassword('x'.repeat(12));
    expect(await Bun.password.verify('x'.repeat(12), hash)).toBe(true);
  });
});
