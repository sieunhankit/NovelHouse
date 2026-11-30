import { getCollection, type CollectionEntry } from 'astro:content';

export type NovelEntry = CollectionEntry<'novels'>;
export type ChapterEntry = CollectionEntry<'chapters'>;

export interface NovelWithStats {
  entry: NovelEntry;
  data: NovelEntry['data'];
  chapters: ChapterEntry[];
  chapterCount: number;
  firstChapter: ChapterEntry | null;
  latestChapter: ChapterEntry | null;
  lastChapterPublishedAt: Date;
  effectiveUpdatedAt: Date;
  totalWordCount: number;
}

export interface TaxonomyItem {
  name: string;
  slug: string;
  count: number;
  novels: NovelWithStats[];
}

export interface LatestChapterUpdate {
  novel: NovelWithStats;
  chapter: ChapterEntry;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function countWords(markdownBody: string | undefined): number {
  if (!markdownBody) return 0;
  const cleaned = markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~\[\]()]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateReadingMinutes(wordCount: number): number {
  return Math.max(1, Math.round(wordCount / 230));
}

export function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

let cachedCatalog: NovelWithStats[] | null = null;

/**
 * Loads all published (non-draft, non-future-scheduled, rights-verified) novels
 * and derives chapter counts, first/latest chapters, and timestamps directly from content.
 */
export async function getPublishedCatalog(now: Date = new Date()): Promise<NovelWithStats[]> {
  if (cachedCatalog) return cachedCatalog;

  const [rawNovels, rawChapters] = await Promise.all([
    getCollection('novels'),
    getCollection('chapters'),
  ]);

  const chaptersByNovel = new Map<string, ChapterEntry[]>();
  for (const ch of rawChapters) {
    if (ch.data.draft) continue;
    if (ch.data.publishedAt.getTime() > now.getTime()) continue;
    const list = chaptersByNovel.get(ch.data.novelSlug) ?? [];
    list.push(ch);
    chaptersByNovel.set(ch.data.novelSlug, list);
  }

  for (const list of chaptersByNovel.values()) {
    list.sort((a, b) => a.data.chapterNumber - b.data.chapterNumber);
  }

  const catalog: NovelWithStats[] = [];

  for (const entry of rawNovels) {
    const data = entry.data;
    if (data.draft) continue;
    if (data.publishedAt.getTime() > now.getTime()) continue;
    if (data.rightsVerificationStatus !== 'verified') continue;

    const chapters = chaptersByNovel.get(data.slug) ?? [];
    const firstChapter = chapters[0] ?? null;
    const latestChapter = chapters[chapters.length - 1] ?? null;
    const lastChapterPublishedAt = latestChapter
      ? latestChapter.data.publishedAt
      : data.publishedAt;
    const effectiveUpdatedAt =
      latestChapter && latestChapter.data.updatedAt.getTime() > data.updatedAt.getTime()
        ? latestChapter.data.updatedAt
        : data.updatedAt;

    let totalWordCount = 0;
    for (const ch of chapters) {
      totalWordCount += countWords(ch.body);
    }

    catalog.push({
      entry,
      data,
      chapters,
      chapterCount: chapters.length,
      firstChapter,
      latestChapter,
      lastChapterPublishedAt,
      effectiveUpdatedAt,
      totalWordCount,
    });
  }

  // Default order: most recently updated first, then title
  catalog.sort((a, b) => {
    const diff = b.effectiveUpdatedAt.getTime() - a.effectiveUpdatedAt.getTime();
    if (diff !== 0) return diff;
    return a.data.title.localeCompare(b.data.title);
  });

  cachedCatalog = catalog;
  return catalog;
}

export async function getNovelBySlug(slug: string): Promise<NovelWithStats | undefined> {
  const catalog = await getPublishedCatalog();
  return catalog.find((item) => item.data.slug === slug);
}

export async function getAllGenres(): Promise<TaxonomyItem[]> {
  const catalog = await getPublishedCatalog();
  const map = new Map<string, TaxonomyItem>();

  for (const novel of catalog) {
    for (const genre of novel.data.genres) {
      const slug = slugify(genre);
      const existing = map.get(slug);
      if (existing) {
        existing.count += 1;
        existing.novels.push(novel);
      } else {
        map.set(slug, { name: genre, slug, count: 1, novels: [novel] });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getAllTags(): Promise<TaxonomyItem[]> {
  const catalog = await getPublishedCatalog();
  const map = new Map<string, TaxonomyItem>();

  for (const novel of catalog) {
    for (const tag of novel.data.tags) {
      const slug = slugify(tag);
      const existing = map.get(slug);
      if (existing) {
        existing.count += 1;
        existing.novels.push(novel);
      } else {
        map.set(slug, { name: tag, slug, count: 1, novels: [novel] });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });
}

export async function getLatestChapterUpdates(limit = 40): Promise<LatestChapterUpdate[]> {
  const catalog = await getPublishedCatalog();
  const updates: LatestChapterUpdate[] = [];

  for (const novel of catalog) {
    for (const chapter of novel.chapters) {
      updates.push({ novel, chapter });
    }
  }

  updates.sort((a, b) => {
    const diff = b.chapter.data.publishedAt.getTime() - a.chapter.data.publishedAt.getTime();
    if (diff !== 0) return diff;
    return b.chapter.data.chapterNumber - a.chapter.data.chapterNumber;
  });

  return updates.slice(0, limit);
}

/**
 * Deterministic build-time related-novels scoring based on shared genres, tags, and source category.
 */
export function getRelatedNovels(
  target: NovelWithStats,
  catalog: NovelWithStats[],
  limit = 4,
): NovelWithStats[] {
  const targetGenres = new Set(target.data.genres.map(slugify));
  const targetTags = new Set(target.data.tags.map(slugify));

  const scored = catalog
    .filter((candidate) => candidate.data.slug !== target.data.slug)
    .map((candidate) => {
      let score = 0;
      for (const g of candidate.data.genres) {
        if (targetGenres.has(slugify(g))) score += 4;
      }
      for (const t of candidate.data.tags) {
        if (targetTags.has(slugify(t))) score += 2;
      }
      if (candidate.data.sourceType === target.data.sourceType) {
        score += 1;
      }
      return { candidate, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.candidate.effectiveUpdatedAt.getTime() - a.candidate.effectiveUpdatedAt.getTime();
    });

  return scored.slice(0, limit).map((item) => item.candidate);
}

export function isOriginalSource(sourceType: NovelEntry['data']['sourceType']): boolean {
  return sourceType === 'original' || sourceType === 'ai-assisted-original';
}
