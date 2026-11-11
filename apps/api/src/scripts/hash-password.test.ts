import { describe, expect, test } from 'bun:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { envFileLine, hashAdminPassword, parsePipedPassword } from './hash-password';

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

describe('hashAdminPassword limits', () => {
  test('rejects passwords over 256 characters', async () => {
    await expect(hashAdminPassword('x'.repeat(257))).rejects.toThrow('256');
  });

  test('accepts exactly 256 characters', async () => {
    const hash = await hashAdminPassword('x'.repeat(256));
    expect(await Bun.password.verify('x'.repeat(256), hash)).toBe(true);
  });
});

describe('parsePipedPassword', () => {
  test('uses only the first line', () => {
    expect(parsePipedPassword('correct horse battery\n')).toBe('correct horse battery');
    expect(parsePipedPassword('correct horse battery\r\n')).toBe('correct horse battery');
    expect(parsePipedPassword('correct horse battery')).toBe('correct horse battery');
    expect(parsePipedPassword('correct horse battery\n\n  \n')).toBe('correct horse battery');
  });

  test('rejects input with further non-empty lines', () => {
    expect(() => parsePipedPassword('first line\nsecond line\n')).toThrow();
  });
});

describe('envFileLine', () => {
  test('escapes every dollar sign', () => {
    expect(envFileLine('$argon2id$v=19$abc')).toBe('ADMIN_PASSWORD_HASH=\\$argon2id\\$v=19\\$abc');
  });

  test('round-trips through a Bun env file to the exact hash', async () => {
    const hash = await Bun.password.hash('correct horse battery', {
      algorithm: 'argon2id',
      memoryCost: 4096,
      timeCost: 2,
    });
    const file = join(tmpdir(), `hash-env-${crypto.randomUUID()}.env`);
    await Bun.write(file, `${envFileLine(hash)}\n`);
    const proc = Bun.spawn(
      [
        process.execPath,
        `--env-file=${file}`,
        '-e',
        'process.stdout.write(process.env.ADMIN_PASSWORD_HASH ?? "")',
      ],
      { cwd: tmpdir(), stdout: 'pipe', stderr: 'pipe' },
    );
    const out = await new Response(proc.stdout).text();
    expect(await proc.exited).toBe(0);
    expect(out).toBe(hash);
    await Bun.file(file).delete();
  });
});
