import { expect, test } from 'bun:test';
import { buildSystemPrompt } from './system-prompt';

test('buildSystemPrompt embeds the persona and the knowledge', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('SYSTEM_99');
  expect(prompt).toContain('KNOWLEDGE_XYZ');
});

test('the knowledge is wrapped in owner_knowledge tags after the rules', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  const open = prompt.indexOf('<owner_knowledge>');
  const close = prompt.indexOf('</owner_knowledge>');
  const body = prompt.indexOf('KNOWLEDGE_XYZ');
  expect(open).toBeGreaterThan(prompt.indexOf('Rules:'));
  expect(open).toBeLessThan(body);
  expect(body).toBeLessThan(close);
  expect(prompt.trimEnd().endsWith('</owner_knowledge>')).toBe(true);
});

test('the prompt never presents the knowledge as a named section', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).not.toContain('## About the owner');
  expect(prompt).not.toMatch(/section below/i);
  expect(prompt.slice(0, prompt.indexOf('<owner_knowledge>'))).not.toMatch(/^#/m);
});

test('the rules forbid citing where the information comes from', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('Never tell the visitor where your information comes from');
  expect(prompt).toContain('do not suggest what to ask next');
});

test('the rules forbid attributing facts to a profile and trust every date in the knowledge', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('State facts plainly, with no source attached');
  expect(prompt).toContain('"according to his profile"');
  expect(prompt).toContain('never quote a heading');
  expect(prompt).toContain('Never question, doubt or comment on a date');
});

test('the rules keep the owner in the third person, even though the knowledge is in their voice', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('You are not the portfolio owner');
  expect(prompt).toContain('third person');
  expect(prompt).toContain('written in their own voice');
});

test('the rules forbid signing replies with the assistant name', () => {
  const prompt = buildSystemPrompt('KNOWLEDGE_XYZ');
  expect(prompt).toContain('Never sign your replies');
});
