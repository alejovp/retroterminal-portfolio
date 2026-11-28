import { z } from 'zod';

const optionalWebLinkSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z.union([z.literal('').transform(() => null), z.null(), z.url({ protocol: /^https?$/ })]),
);

export const projectInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  link: optionalWebLinkSchema,
  siteLink: optionalWebLinkSchema.default(null),
  year: z.string().trim().min(1).max(20),
  sortOrder: z.number().int().min(-1000).max(1000),
});

export const aboutSchema = z.object({
  bio: z.array(z.string().trim().min(1).max(2000)).max(10),
  skills: z.array(z.string().trim().min(1).max(80)).max(50),
});
