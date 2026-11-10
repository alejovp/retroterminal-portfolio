import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { passkeys } from '../db/schema';
import { createTestDb } from '../db/test-db';
import { createChallengeStore } from './challenges';
import { createPasskeyService, type WebAuthnVerifier } from './passkeys';

const RP_ID = 'example.test';
const ORIGIN = 'https://example.test';

type Calls = Record<keyof WebAuthnVerifier, any[]>;

function fakeVerifier(overrides: Record<string, unknown> = {}) {
  const calls: Calls = {
    generateRegistrationOptions: [],
    verifyRegistrationResponse: [],
    generateAuthenticationOptions: [],
    verifyAuthenticationResponse: [],
  };
  const verifier = {
    generateRegistrationOptions: async (opts: unknown) => {
      calls.generateRegistrationOptions.push(opts);
      return { challenge: 'reg-challenge' };
    },
    verifyRegistrationResponse: async (opts: unknown) => {
      calls.verifyRegistrationResponse.push(opts);
      return {
        verified: true,
        registrationInfo: {
          credential: {
            id: 'cred-1',
            publicKey: new Uint8Array([0, 1, 2, 250, 255]),
            counter: 0,
            transports: ['internal'],
          },
        },
      };
    },
    generateAuthenticationOptions: async (opts: unknown) => {
      calls.generateAuthenticationOptions.push(opts);
      return { challenge: 'auth-challenge' };
    },
    verifyAuthenticationResponse: async (opts: unknown) => {
      calls.verifyAuthenticationResponse.push(opts);
      return { verified: true, authenticationInfo: { newCounter: 7 } };
    },
    ...overrides,
  } as unknown as WebAuthnVerifier;
  return { verifier, calls };
}

async function setup(overrides: Record<string, unknown> = {}, now?: () => number) {
  const db = await createTestDb();
  const challenges = createChallengeStore(now ? { now } : {});
  const { verifier, calls } = fakeVerifier(overrides);
  const service = createPasskeyService({ db, challenges, rpId: RP_ID, origin: ORIGIN, verifier });
  return { db, challenges, service, calls };
}

async function insertPasskey(db: Awaited<ReturnType<typeof createTestDb>>, id = 'cred-1') {
  await db.insert(passkeys).values({
    id,
    publicKey: new Uint8Array([9, 8, 7, 0, 255]),
    counter: 3,
    transports: ['usb'],
    label: 'Key',
  });
}

describe('passkey service', () => {
  test('registrationOptions passes rpID, user name and existing passkeys, and stores the challenge with the label', async () => {
    const { db, challenges, service, calls } = await setup();
    await insertPasskey(db);
    const result = await service.registrationOptions('MacBook');
    const opts = calls.generateRegistrationOptions[0];
    expect(opts.rpID).toBe(RP_ID);
    expect(opts.rpName).toBe('retroterminal-portfolio');
    expect(opts.userName).toBe('admin');
    expect(opts.attestationType).toBe('none');
    expect(opts.authenticatorSelection).toEqual({
      residentKey: 'preferred',
      userVerification: 'preferred',
    });
    expect(opts.excludeCredentials).toEqual([{ id: 'cred-1', transports: ['usb'] }]);
    expect(result.options).toEqual({ challenge: 'reg-challenge' });
    expect(challenges.take(result.challengeId)).toEqual({
      challenge: 'reg-challenge',
      label: 'MacBook',
    });
  });

  test('register inserts a passkey with the stored label and consumes the challenge', async () => {
    const { db, service, calls } = await setup();
    const { challengeId } = await service.registrationOptions('MacBook');
    expect(await service.register(challengeId, { any: 'response' })).toBe('ok');
    const rows = await db.select().from(passkeys);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe('cred-1');
    expect(rows[0]!.label).toBe('MacBook');
    expect(rows[0]!.counter).toBe(0);
    expect(rows[0]!.transports).toEqual(['internal']);
    expect(Array.from(rows[0]!.publicKey)).toEqual([0, 1, 2, 250, 255]);
    const call = calls.verifyRegistrationResponse[0];
    expect(call.expectedOrigin).toBe(ORIGIN);
    expect(call.expectedRPID).toBe(RP_ID);
    expect(call.expectedChallenge).toBe('reg-challenge');
    expect(call.response).toEqual({ any: 'response' });
    expect(await service.register(challengeId, {})).toBe('invalid');
    expect(await db.select().from(passkeys)).toHaveLength(1);
  });

  test('register with verified false is invalid, inserts nothing and consumes the challenge', async () => {
    const { db, service } = await setup({
      verifyRegistrationResponse: async () => ({ verified: false }),
    });
    const { challengeId } = await service.registrationOptions('MacBook');
    expect(await service.register(challengeId, {})).toBe('invalid');
    expect(await db.select().from(passkeys)).toHaveLength(0);
    expect(await service.register(challengeId, {})).toBe('invalid');
  });

  test('register with a throwing verifier is invalid and does not rethrow', async () => {
    const { db, service, challenges } = await setup({
      verifyRegistrationResponse: async () => {
        throw new Error('secret detail');
      },
    });
    const { challengeId } = await service.registrationOptions('MacBook');
    expect(await service.register(challengeId, {})).toBe('invalid');
    expect(await db.select().from(passkeys)).toHaveLength(0);
    expect(challenges.take(challengeId)).toBeNull();
  });

  test('register with an unknown challenge is invalid without calling the verifier', async () => {
    const { service, calls } = await setup();
    expect(await service.register('missing', {})).toBe('invalid');
    expect(calls.verifyRegistrationResponse).toHaveLength(0);
  });

  test('register with an expired challenge is invalid without calling the verifier', async () => {
    let t = 0;
    const { service, calls } = await setup({}, () => t);
    const { challengeId } = await service.registrationOptions('MacBook');
    t = 5 * 60_000 + 1;
    expect(await service.register(challengeId, {})).toBe('invalid');
    expect(calls.verifyRegistrationResponse).toHaveLength(0);
  });

  test('loginOptions returns none when there are no passkeys', async () => {
    const { service, calls } = await setup();
    expect(await service.loginOptions()).toBe('none');
    expect(calls.generateAuthenticationOptions).toHaveLength(0);
  });

  test('loginOptions passes rpID and allowCredentials and stores the challenge', async () => {
    const { db, challenges, service, calls } = await setup();
    await insertPasskey(db);
    const result = await service.loginOptions();
    if (result === 'none') throw new Error('expected options');
    const opts = calls.generateAuthenticationOptions[0];
    expect(opts.rpID).toBe(RP_ID);
    expect(opts.allowCredentials).toEqual([{ id: 'cred-1', transports: ['usb'] }]);
    expect(result.options).toEqual({ challenge: 'auth-challenge' });
    expect(challenges.take(result.challengeId)).toEqual({ challenge: 'auth-challenge' });
  });

  test('login with a registration challenge is invalid without calling the verifier', async () => {
    const { db, service, calls } = await setup();
    await insertPasskey(db);
    const { challengeId } = await service.registrationOptions('MacBook');
    expect(await service.login(challengeId, { id: 'cred-1' })).toBe('invalid');
    expect(calls.verifyAuthenticationResponse).toHaveLength(0);
  });

  test('login with an unknown credential is invalid and consumes the challenge', async () => {
    const { db, challenges, service, calls } = await setup();
    await insertPasskey(db);
    const result = await service.loginOptions();
    if (result === 'none') throw new Error('expected options');
    expect(await service.login(result.challengeId, { id: 'other' })).toBe('invalid');
    expect(calls.verifyAuthenticationResponse).toHaveLength(0);
    expect(challenges.take(result.challengeId)).toBeNull();
  });

  test('login success updates counter and lastUsedAt and passes stored bytes to the verifier', async () => {
    const { db, service, calls } = await setup();
    await insertPasskey(db);
    const stored = await db.select().from(passkeys).where(eq(passkeys.id, 'cred-1'));
    expect(Array.from(stored[0]!.publicKey)).toEqual([9, 8, 7, 0, 255]);
    expect(stored[0]!.lastUsedAt).toBeNull();

    const result = await service.loginOptions();
    if (result === 'none') throw new Error('expected options');
    const response = { id: 'cred-1' };
    expect(await service.login(result.challengeId, response)).toBe('ok');

    const call = calls.verifyAuthenticationResponse[0];
    expect(call.expectedOrigin).toBe(ORIGIN);
    expect(call.expectedRPID).toBe(RP_ID);
    expect(call.expectedChallenge).toBe('auth-challenge');
    expect(call.response).toBe(response);
    expect(call.credential.id).toBe('cred-1');
    expect(Array.from(call.credential.publicKey)).toEqual([9, 8, 7, 0, 255]);
    expect(call.credential.counter).toBe(3);
    expect(call.credential.transports).toEqual(['usb']);

    const after = await db.select().from(passkeys).where(eq(passkeys.id, 'cred-1'));
    expect(after[0]!.counter).toBe(7);
    expect(after[0]!.lastUsedAt).toBeInstanceOf(Date);
  });

  test('login with verified false or a throwing verifier is invalid and leaves the row unchanged', async () => {
    for (const override of [
      async () => ({ verified: false }),
      async () => {
        throw new Error('boom');
      },
    ]) {
      const { db, service } = await setup({ verifyAuthenticationResponse: override });
      await insertPasskey(db);
      const result = await service.loginOptions();
      if (result === 'none') throw new Error('expected options');
      expect(await service.login(result.challengeId, { id: 'cred-1' })).toBe('invalid');
      const rows = await db.select().from(passkeys);
      expect(rows[0]!.counter).toBe(3);
      expect(rows[0]!.lastUsedAt).toBeNull();
    }
  });

  test('login with an expired challenge is invalid without calling the verifier', async () => {
    let t = 0;
    const { db, service, calls } = await setup({}, () => t);
    await insertPasskey(db);
    const result = await service.loginOptions();
    if (result === 'none') throw new Error('expected options');
    t = 5 * 60_000 + 1;
    expect(await service.login(result.challengeId, { id: 'cred-1' })).toBe('invalid');
    expect(calls.verifyAuthenticationResponse).toHaveLength(0);
  });
});
