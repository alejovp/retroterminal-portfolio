import { describe, expect, test } from 'bun:test';
import { aboutSchema, projectInputSchema } from './index';

const base = {
  title: 'Title',
  description: 'Desc',
  tags: ['a'],
  link: null,
  siteLink: null,
  year: '2024',
  sortOrder: 0,
};

describe('projectInputSchema', () => {
  test('parses valid input and trims', () => {
    const r = projectInputSchema.parse({ ...base, title: '  T  ', description: '  D  ' });
    expect(r.title).toBe('T');
    expect(r.description).toBe('D');
  });
  test('link handling', () => {
    expect(projectInputSchema.parse({ ...base, link: '' }).link).toBeNull();
    expect(projectInputSchema.safeParse({ ...base, link: 'ftp://x' }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...base, link: 'notaurl' }).success).toBe(false);
    expect(projectInputSchema.safeParse({ ...base, link: 'https://a.dev/x' }).success).toBe(true);
  });
  test('site link is optional and checked like link', () => {
    const { siteLink: _siteLink, ...withoutSiteLink } = base;

    expect(projectInputSchema.parse(withoutSiteLink).siteLink).toBeNull();
    expect(projectInputSchema.parse({ ...base, siteLink: ' https://a.dev ' }).siteLink).toBe(
      'https://a.dev',
    );
    expect(projectInputSchema.safeParse({ ...base, siteLink: 'notaurl' }).success).toBe(false);
  });

  test('trims link and rejects blank title', () => {
    expect(projectInputSchema.parse({ ...base, link: '   ' }).link).toBeNull();
    expect(projectInputSchema.parse({ ...base, link: ' https://a.dev/x ' }).link).toBe(
      'https://a.dev/x',
    );
    expect(projectInputSchema.safeParse({ ...base, title: '   ' }).success).toBe(false);
  });
  test('limits', () => {
    const ok = (o: object) => projectInputSchema.safeParse({ ...base, ...o }).success;
    expect(ok({ title: 'a'.repeat(120) })).toBe(true);
    expect(ok({ title: 'a'.repeat(121) })).toBe(false);
    expect(ok({ description: 'a'.repeat(2001) })).toBe(false);
    expect(ok({ tags: Array(21).fill('a') })).toBe(false);
    expect(ok({ tags: ['a'.repeat(41)] })).toBe(false);
    expect(ok({ year: 'a'.repeat(21) })).toBe(false);
    expect(ok({ sortOrder: 1.5 })).toBe(false);
    expect(ok({ sortOrder: 1001 })).toBe(false);
    expect(ok({ sortOrder: -1000 })).toBe(true);
  });
});

describe('aboutSchema', () => {
  const ok = (o: object) => aboutSchema.safeParse(o).success;
  test('limits', () => {
    expect(ok({ bio: Array(11).fill('a'), skills: [] })).toBe(false);
    expect(ok({ bio: ['a'.repeat(2001)], skills: [] })).toBe(false);
    expect(ok({ bio: [], skills: Array(51).fill('a') })).toBe(false);
    expect(ok({ bio: [], skills: ['a'.repeat(81)] })).toBe(false);
    expect(ok({ bio: [], skills: [] })).toBe(true);
  });
  test('minimum lengths', () => {
    expect(ok({ bio: [''], skills: [] })).toBe(false);
    expect(ok({ bio: ['  '], skills: [] })).toBe(false);
    expect(ok({ bio: [], skills: [''] })).toBe(false);
    expect(ok({ bio: [], skills: ['  '] })).toBe(false);
    expect(ok({ bio: [], skills: ['a'] })).toBe(true);
    expect(ok({ bio: [], skills: ['a'.repeat(80)] })).toBe(true);
  });
});
