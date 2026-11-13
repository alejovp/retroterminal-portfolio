import { describe, expect, test } from 'bun:test';
import { UnauthorizedError } from '../../shared/http/api-errors';
import { createTestDb } from '../../db/test-db';
import { PASSWORD, PASSWORD_HASH } from '../../test/setup-app';
import { createAuthService } from './auth.service';
import { createSessionRepository, credentialFingerprint } from './session.repository';

async function setupService(adminPasswordHash: string | null = PASSWORD_HASH) {
  const sessions = createSessionRepository(await createTestDb(), {
    credentialFingerprint: adminPasswordHash ? credentialFingerprint(adminPasswordHash) : undefined,
  });
  if (adminPasswordHash !== null) {
    return createAuthService({ sessions, adminPasswordHash });
  }

  return createAuthService({ sessions });
}

describe('auth service', () => {
  test('login with the right password returns a token that is a valid session', async () => {
    const service = await setupService();
    const token = await service.login(PASSWORD);
    expect(await service.isSessionValid(token)).toBe(true);
  });

  test('login with a wrong password throws UnauthorizedError', async () => {
    const service = await setupService();
    await expect(service.login('wrong password')).rejects.toBeInstanceOf(UnauthorizedError);
  });

  test('logout ends the session', async () => {
    const service = await setupService();
    const token = await service.login(PASSWORD);
    await service.logout(token);
    expect(await service.isSessionValid(token)).toBe(false);
  });

  test('isLoginEnabled is false without a password hash', async () => {
    expect((await setupService()).isLoginEnabled()).toBe(true);
    expect((await setupService(null)).isLoginEnabled()).toBe(false);
  });
});
