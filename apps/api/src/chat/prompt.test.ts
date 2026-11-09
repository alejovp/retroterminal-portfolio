import { expect, test } from 'bun:test';
import { buildSystemPrompt } from './prompt';

test('buildSystemPrompt embeds the persona and the knowledge', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('SYSTEM_99');
  expect(prompt).toContain('## About the owner');
  expect(prompt).toContain('KNOWLEDGE_XYZ');
  expect(prompt.indexOf('KNOWLEDGE_XYZ')).toBeGreaterThan(prompt.indexOf('## About the owner'));
});
