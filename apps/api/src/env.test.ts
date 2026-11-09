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
};

describe('loadEnv', () => {
  test('applies defaults and parses values', async () => {
    const env = await loadEnv(valid);
    expect(env.llmBaseUrl).toBe('https://openrouter.ai/api/v1');
    expect(env.port).toBe(8080);
    expect(env.allowedOrigins).toEqual(['https://a.dev', 'http://localhost:3000']);
    expect(env.knowledge).toBe(knowledgeText);
    expect(env.llmMaxTokens).toBe(1500);
    expect(env.llmReasoningEffort).toBeUndefined();
  });

  test('parses LLM_MAX_TOKENS and LLM_REASONING_EFFORT', async () => {
    const env = await loadEnv({ ...valid, LLM_MAX_TOKENS: '800', LLM_REASONING_EFFORT: 'low' });
    expect(env.llmMaxTokens).toBe(800);
    expect(env.llmReasoningEffort).toBe('low');
  });

  test('treats empty LLM_MAX_TOKENS and LLM_REASONING_EFFORT as unset', async () => {
    const env = await loadEnv({ ...valid, LLM_MAX_TOKENS: '', LLM_REASONING_EFFORT: '' });
    expect(env.llmMaxTokens).toBe(1500);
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

  test('never includes secret values in errors', async () => {
    const { LLM_MODEL: _omit, ...rest } = valid;
    const error = await loadEnv({ ...rest, LLM_API_KEY: 'sk-secret-123' }).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain('sk-secret-123');
  });
});
