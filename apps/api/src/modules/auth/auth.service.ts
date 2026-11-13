import { UnauthorizedError } from '../../shared/http/api-errors';
import type { SessionRepository } from './session.repository';

export type AuthService = {
  isLoginEnabled(): boolean;
  login(password: string): Promise<string>;
  isSessionValid(token: string | undefined): Promise<boolean>;
  logout(token: string | undefined): Promise<void>;
};

export type AuthServiceDeps = {
  sessions: SessionRepository;
  adminPasswordHash?: string;
};

export function createAuthService({ sessions, adminPasswordHash }: AuthServiceDeps): AuthService {
  return {
    isLoginEnabled() {
      return Boolean(adminPasswordHash);
    },
    async login(password) {
      if (!adminPasswordHash || !(await Bun.password.verify(password, adminPasswordHash))) {
        throw new UnauthorizedError();
      }

      return sessions.create();
    },
    async isSessionValid(token) {
      if (!token) {
        return false;
      }

      return sessions.isValid(token);
    },
    async logout(token) {
      if (token) {
        await sessions.destroy(token);
      }
    },
  };
}
