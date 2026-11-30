import { SITE_CONFIG } from '@config/site';
import type { ChapterEntry, NovelWithStats } from './catalog';

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function buildCanonicalUrl(pathname: string): string {
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${SITE_CONFIG.siteUrl}${normalizedPath}`;
}

export function buildWebsiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_CONFIG.brandName,
    url: `${SITE_CONFIG.siteUrl}/`,
    description: SITE_CONFIG.description,
    inLanguage: SITE_CONFIG.language,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_CONFIG.siteUrl}/search/?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.href),
    })),
  };
}

export function buildBookJsonLd(novel: NovelWithStats) {
  const { data } = novel;
  const bookUrl = buildCanonicalUrl(`/novel/${data.slug}/`);
  const coverUrl = buildCanonicalUrl(data.cover);

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: data.title,
    url: bookUrl,
    image: coverUrl,
    description: data.description,
    inLanguage: data.language,
    genre: data.genres,
    keywords: data.tags.join(', '),
    author: {
      '@type': 'Person',
      name: data.author,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.brandName,
      url: `${SITE_CONFIG.siteUrl}/`,
    },
    datePublished: data.publishedAt.toISOString(),
    dateModified: novel.effectiveUpdatedAt.toISOString(),
    isAccessibleForFree: true,
    numberOfPages: novel.chapterCount,
  };

  if (data.translator) {
    schema.translator = {
      '@type': 'Person',
      name: data.translator,
    };
  }
  if (data.edition) {
    schema.bookEdition = data.edition;
  }
  if (data.originalPublicationYear) {
    schema.copyrightYear = data.originalPublicationYear;
  }

  return schema;
}

export function buildChapterJsonLd(
  novel: NovelWithStats,
  chapter: ChapterEntry,
  wordCount: number,
) {
  const chapterUrl = buildCanonicalUrl(
    `/novel/${novel.data.slug}/chapter/${chapter.data.chapterNumber}/`,
  );
  const novelUrl = buildCanonicalUrl(`/novel/${novel.data.slug}/`);

  return {
    '@context': 'https://schema.org',
    '@type': 'Chapter',
    name: `Chapter ${chapter.data.chapterNumber}: ${chapter.data.title}`,
    headline: chapter.data.title,
    position: chapter.data.chapterNumber,
    url: chapterUrl,
    inLanguage: novel.data.language,
    wordCount,
    isAccessibleForFree: true,
    datePublished: chapter.data.publishedAt.toISOString(),
    dateModified: chapter.data.updatedAt.toISOString(),
    author: {
      '@type': 'Person',
      name: novel.data.author,
    },
    isPartOf: {
      '@type': 'Book',
      name: novel.data.title,
      url: novelUrl,
    },
  };
}
