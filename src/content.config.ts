import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const SOURCE_TYPES = [
  'original',
  'ai-assisted-original',
  'public-domain',
  'licensed',
] as const;

export const NOVEL_STATUSES = ['ongoing', 'completed', 'hiatus'] as const;

export const RIGHTS_STATUSES = ['verified', 'pending', 'needs-review'] as const;

const editorialAdditionsSchema = z
  .object({
    introduction: z.string().min(1).optional(),
    historicalContext: z.string().min(1).optional(),
    characterGuide: z
      .array(
        z.object({
          name: z.string().min(1),
          role: z.string().min(1),
          description: z.string().min(1),
        }),
      )
      .optional(),
    readingGuide: z.string().min(1).optional(),
    editionNotes: z.string().min(1).optional(),
    glossary: z
      .array(
        z.object({
          term: z.string().min(1),
          definition: z.string().min(1),
        }),
      )
      .optional(),
  })
  .optional();

export const novelSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
  title: z.string().min(1).max(180),
  author: z.string().min(1).max(120),
  description: z.string().min(20).max(2000),
  cover: z
    .string()
    .regex(/^\/covers\/[a-z0-9-]+\.(webp|avif|png|jpg|jpeg)$/, 'Cover must be a valid /covers/ path'),
  genres: z.array(z.string().min(1)).min(1),
  tags: z.array(z.string().min(1)).default([]),
  language: z.string().min(2).max(10).default('en'),
  status: z.enum(NOVEL_STATUSES),
  sourceType: z.enum(SOURCE_TYPES),
  sourceUrl: z.url().optional().or(z.literal('')),
  originalPublicationYear: z.number().int().min(1000).max(2100).optional(),
  edition: z.string().max(200).optional(),
  translator: z.string().max(120).optional(),
  license: z.string().min(2).max(300),
  attribution: z.string().min(2).max(400),
  rightsTerritories: z.array(z.string().min(2)).min(1),
  rightsVerificationStatus: z.enum(RIGHTS_STATUSES),
  aiAssisted: z.boolean(),
  editorialDisclosure: z.string().min(10).max(1000),
  contentWarnings: z.array(z.string().min(1)).default([]),
  featured: z.boolean().default(false),
  draft: z.boolean().default(false),
  demoContent: z.boolean().default(false),
  publishedAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  editorialAdditions: editorialAdditionsSchema,
});

export const chapterSchema = z.object({
  novelSlug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'novelSlug must be lowercase kebab-case'),
  chapterNumber: z.number().int().positive(),
  title: z.string().min(1).max(200),
  publishedAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  draft: z.boolean().default(false),
});

const novels = defineCollection({
  loader: glob({
    pattern: '*/novel.json',
    base: './src/content/novels',
  }),
  schema: novelSchema,
});

const chapters = defineCollection({
  loader: glob({
    pattern: '*/chapters/*.md',
    base: './src/content/novels',
  }),
  schema: chapterSchema,
});

export const collections = { novels, chapters };
