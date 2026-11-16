import { describe, expect, test } from 'bun:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnv } from './env';

const knowledgePath = join(tmpdir(), `portfolio-${crypto.randomUUID()}.md`);
const knowledgeText = '# Knowledge\nHello';
await Bun.write(knowledgePath, knowledgeText);

const valid = {
  LLM_API_KEY: 'sk-test',
  LLM_MODEL: 'some/model',
  CHAT_KNOWLEDGE_PATH: knowledgePath,
  ALLOWED_ORIGINS: 'https://a.dev, http://localhost:3000',
  DATABASE_URL: 'postgres://user:pw-secret@host/db',
  SITE_ORIGIN: 'http://localhost:3000',
};

const realHash = await Bun.password.hash('correct horse battery', {
  algorithm: 'argon2id',
  memoryCost: 4096,
  timeCost: 2,
});

describe('loadEnv', () => {
  test('applies defaults and parses values', async () => {
    const env = await loadEnv(valid);
    expect(env.llmBaseUrl).toBe('https://openrouter.ai/api/v1');
    expect(env.port).toBe(8080);
    expect(env.allowedOrigins).toEqual(['https://a.dev', 'http://localhost:3000']);
    expect(env.knowledge).toBe(knowledgeText);
    expect(env.llmMaxTokens).toBeUndefined();
    expect(env.llmReasoningEffort).toBeUndefined();
  });

  test('defaults GITHUB_REPOSITORY and keeps githubToken undefined when empty', async () => {
    const env = await loadEnv({ ...valid, GITHUB_TOKEN: '', GITHUB_REPOSITORY: '' });
    expect(env.githubRepository).toBe('alejovp/retroterminal-portfolio');
    expect(env.githubToken).toBeUndefined();
  });

  test('parses GITHUB_REPOSITORY and GITHUB_TOKEN', async () => {
    const env = await loadEnv({ ...valid, GITHUB_REPOSITORY: 'a/b.c', GITHUB_TOKEN: 'ghp_x' });
    expect(env.githubRepository).toBe('a/b.c');
    expect(env.githubToken).toBe('ghp_x');
  });

  test('rejects an invalid GITHUB_REPOSITORY', async () => {
    await expect(loadEnv({ ...valid, GITHUB_REPOSITORY: 'not a repo' })).rejects.toThrow(
      'GITHUB_REPOSITORY',
    );
  });

  test('parses LLM_MAX_TOKENS and LLM_REASONING_EFFORT', async () => {
    const env = await loadEnv({ ...valid, LLM_MAX_TOKENS: '800', LLM_REASONING_EFFORT: 'low' });
    expect(env.llmMaxTokens).toBe(800);
    expect(env.llmReasoningEffort).toBe('low');
  });

  test('treats empty LLM_MAX_TOKENS and LLM_REASONING_EFFORT as unset', async () => {
    const env = await loadEnv({ ...valid, LLM_MAX_TOKENS: '', LLM_REASONING_EFFORT: '' });
    expect(env.llmMaxTokens).toBeUndefined();
    expect(env.llmReasoningEffort).toBeUndefined();
  });

  test('rejects an invalid LLM_MAX_TOKENS', async () => {
    await expect(loadEnv({ ...valid, LLM_MAX_TOKENS: '0' })).rejects.toThrow('LLM_MAX_TOKENS');
  });

  test('rejects an unknown LLM_REASONING_EFFORT', async () => {
    await expect(loadEnv({ ...valid, LLM_REASONING_EFFORT: 'extreme' })).rejects.toThrow(
      'LLM_REASONING_EFFORT',
    );
  });

  test('rejects a missing LLM_API_KEY', async () => {
    const { LLM_API_KEY: _omit, ...rest } = valid;
    await expect(loadEnv(rest)).rejects.toThrow('LLM_API_KEY');
  });

  test('rejects an unreadable knowledge path', async () => {
    await expect(
      loadEnv({ ...valid, CHAT_KNOWLEDGE_PATH: join(tmpdir(), 'missing-file.md') }),
    ).rejects.toThrow('CHAT_KNOWLEDGE_PATH');
  });

  test('parses database, site origin and password hash variables', async () => {
    const env = await loadEnv({ ...valid, ADMIN_PASSWORD_HASH: realHash });
    expect(env.databaseUrl).toBe(valid.DATABASE_URL);
    expect(env.siteOrigin).toBe('http://localhost:3000');
    expect(env.adminPasswordHash).toBe(realHash);
  });

  test('treats missing or empty ADMIN_PASSWORD_HASH as unset', async () => {
    expect((await loadEnv(valid)).adminPasswordHash).toBeUndefined();
    expect(
      (await loadEnv({ ...valid, ADMIN_PASSWORD_HASH: '' })).adminPasswordHash,
    ).toBeUndefined();
  });

  test('rejects a malformed ADMIN_PASSWORD_HASH without printing it', async () => {
    for (const value of [
      'plain-password-secret',
      '$argon2i$v=19$m=4096,t=2,p=1$abc$def',
      '$2b$10$abcdef',
    ]) {
      const error = await loadEnv({ ...valid, ADMIN_PASSWORD_HASH: value }).catch((e: Error) => e);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('ADMIN_PASSWORD_HASH');
      expect((error as Error).message).not.toContain(value);
    }
  });

  test('rejects a missing DATABASE_URL without printing values', async () => {
    const { DATABASE_URL: _omit, ...rest } = valid;
    const error = await loadEnv({ ...rest, LLM_API_KEY: 'sk-secret-123' }).catch((e: Error) => e);
    expect((error as Error).message).toContain('DATABASE_URL');
    expect((error as Error).message).not.toContain('sk-secret-123');
  });

  test('rejects an argon2id-prefixed hash that cannot be parsed, without printing it', async () => {
    for (const value of ['$argon2id$garbage', realHash.slice(0, -10)]) {
      const error = await loadEnv({ ...valid, ADMIN_PASSWORD_HASH: value }).catch((e: Error) => e);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('ADMIN_PASSWORD_HASH');
      expect((error as Error).message).not.toContain(value);
    }
  });

  test('rejects a missing or invalid SITE_ORIGIN', async () => {
    const { SITE_ORIGIN: _omit, ...rest } = valid;
    await expect(loadEnv(rest)).rejects.toThrow('SITE_ORIGIN');
    await expect(loadEnv({ ...valid, SITE_ORIGIN: 'not a url' })).rejects.toThrow('SITE_ORIGIN');
  });

  test('never includes secret values in errors', async () => {
    const { LLM_MODEL: _omit, ...rest } = valid;
    const error = await loadEnv({ ...rest, LLM_API_KEY: 'sk-secret-123' }).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain('sk-secret-123');
  });
});

describe('loadEnv site origin consistency', () => {
  test('accepts an origin listed in ALLOWED_ORIGINS', async () => {
    await expect(loadEnv(valid)).resolves.toBeDefined();
  });

  test('normalizes SITE_ORIGIN to its origin', async () => {
    const env = await loadEnv({ ...valid, SITE_ORIGIN: 'https://a.dev/' });
    expect(env.siteOrigin).toBe('https://a.dev');
  });

  test('rejects an origin missing from ALLOWED_ORIGINS', async () => {
    await expect(loadEnv({ ...valid, SITE_ORIGIN: 'http://localhost:4000' })).rejects.toThrow(
      'SITE_ORIGIN',
    );
  });
});
