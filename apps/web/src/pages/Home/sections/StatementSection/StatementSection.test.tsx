import { render } from '@tests/test-utils';
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitWords } from './split-words';
import { StatementSection, statement } from './StatementSection';

describe('StatementSection', () => {
  test('splits the statement into words that read as the sentence', () => {
    const { container } = render(<StatementSection />);
    const words = container.querySelectorAll('.statement-word');

    expect(words.length).toBe(statement.split(' ').length);
    expect(words[0]?.closest('p')?.textContent?.trim()).toBe(statement);
  });

  test('has a word position rule in the stylesheet for every statement word', () => {
    const stylesheet = readFileSync(join(import.meta.dir, 'statement-section.css'), 'utf8');
    const wordRules = stylesheet.match(/\.statement-word:nth-of-type\(\d+\)/g) ?? [];
    const wordCount = splitWords(statement).length;

    expect(wordRules.length).toBe(wordCount);
    expect(stylesheet).toContain(`--word-count: ${wordCount};`);
  });
});
