import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { passkeys } from '../db/schema';
import type { ChallengeStore } from './challenges';

export type WebAuthnVerifier = {
  generateRegistrationOptions: typeof generateRegistrationOptions;
  verifyRegistrationResponse: typeof verifyRegistrationResponse;
  generateAuthenticationOptions: typeof generateAuthenticationOptions;
  verifyAuthenticationResponse: typeof verifyAuthenticationResponse;
};

export type PasskeyService = {
  registrationOptions(label: string): Promise<{ options: unknown; challengeId: string }>;
  register(challengeId: string, response: unknown): Promise<'ok' | 'invalid'>;
  loginOptions(): Promise<{ options: unknown; challengeId: string } | 'none'>;
  login(challengeId: string, response: { id: string }): Promise<'ok' | 'invalid'>;
};

type Transports = NonNullable<
  Parameters<typeof verifyAuthenticationResponse>[0]['credential']['transports']
>;

const defaultVerifier: WebAuthnVerifier = {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
};

export function createPasskeyService(deps: {
  db: Db;
  challenges: ChallengeStore;
  rpId: string;
  origin: string;
  verifier?: WebAuthnVerifier;
}): PasskeyService {
  const { db, challenges, rpId, origin } = deps;
  const verifier = deps.verifier ?? defaultVerifier;

  async function listCredentials() {
    const rows = await db.select().from(passkeys);
    return rows.map((row) => ({ id: row.id, transports: row.transports }));
  }

  return {
    async registrationOptions(label) {
      const options = await verifier.generateRegistrationOptions({
        rpName: 'retroterminal-portfolio',
        rpID: rpId,
        userName: 'admin',
        attestationType: 'none',
        excludeCredentials: await listCredentials(),
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
      });
      const challengeId = challenges.put({ challenge: options.challenge, label });
      return { options, challengeId };
    },

    async register(challengeId, response) {
      const entry = challenges.take(challengeId);
      if (!entry || entry.label === undefined) return 'invalid';
      try {
        const result = await verifier.verifyRegistrationResponse({
          response: response as Parameters<typeof verifyRegistrationResponse>[0]['response'],
          expectedChallenge: entry.challenge,
          expectedOrigin: origin,
          expectedRPID: rpId,
        });
        if (!result.verified || !result.registrationInfo) return 'invalid';
        const { credential } = result.registrationInfo;
        await db.insert(passkeys).values({
          id: credential.id,
          publicKey: credential.publicKey,
          counter: credential.counter,
          transports: credential.transports ?? [],
          label: entry.label,
        });
        return 'ok';
      } catch {
        return 'invalid';
      }
    },

    async loginOptions() {
      const credentials = await listCredentials();
      if (credentials.length === 0) return 'none';
      const options = await verifier.generateAuthenticationOptions({
        rpID: rpId,
        allowCredentials: credentials,
      });
      const challengeId = challenges.put({ challenge: options.challenge });
      return { options, challengeId };
    },

    async login(challengeId, response) {
      const entry = challenges.take(challengeId);
      if (!entry || entry.label !== undefined) return 'invalid';
      try {
        const [row] = await db.select().from(passkeys).where(eq(passkeys.id, response.id));
        if (!row) return 'invalid';
        const result = await verifier.verifyAuthenticationResponse({
          response: response as Parameters<typeof verifyAuthenticationResponse>[0]['response'],
          expectedChallenge: entry.challenge,
          expectedOrigin: origin,
          expectedRPID: rpId,
          credential: {
            id: row.id,
            publicKey: row.publicKey as Uint8Array<ArrayBuffer>,
            counter: row.counter,
            transports: row.transports as Transports,
          },
        });
        if (!result.verified) return 'invalid';
        await db
          .update(passkeys)
          .set({ counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() })
          .where(eq(passkeys.id, row.id));
        return 'ok';
      } catch {
        return 'invalid';
      }
    },
  };
}
