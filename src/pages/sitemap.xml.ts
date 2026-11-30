import type { APIRoute } from 'astro';
import { SITE_CONFIG } from '@config/site';
import { getAllGenres, getAllTags, getPublishedCatalog } from '@lib/catalog';
import { buildCanonicalUrl } from '@lib/seo';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface UrlEntry {
  loc: string;
  lastmod?: string;
}

export const GET: APIRoute = async () => {
  const [catalog, genres, tags] = await Promise.all([
    getPublishedCatalog(),
    getAllGenres(),
    getAllTags(),
  ]);

  // Exclude unfinished/demo sample content from production sitemaps per policy
  const indexableNovels = catalog.filter((n) => !n.data.demoContent);
  const urls: UrlEntry[] = [];

  const staticPaths = [
    '/',
    '/novels/',
    '/originals/',
    '/classics/',
    '/latest/',
    '/completed/',
    '/genres/',
    '/tags/',
    '/about/',
    '/contact/',
    '/privacy/',
    '/terms/',
    '/copyright/',
    '/editorial-policy/',
  ];

  for (const p of staticPaths) {
    urls.push({ loc: buildCanonicalUrl(p) });
  }

  // Paginated /novels/page/[page]/ for real indexable novels
  const totalCatalogPages = Math.ceil(
    indexableNovels.length / SITE_CONFIG.pagination.novelsPerPage,
  );
  for (let page = 2; page <= totalCatalogPages; page++) {
    urls.push({ loc: buildCanonicalUrl(`/novels/page/${page}/`) });
  }

  // Non-empty genres containing at least 1 indexable novel
  for (const genre of genres) {
    const realCount = genre.novels.filter((n) => !n.data.demoContent).length;
    if (realCount === 0) continue;
    urls.push({ loc: buildCanonicalUrl(`/genre/${genre.slug}/`) });
    const genrePages = Math.ceil(realCount / SITE_CONFIG.pagination.novelsPerPage);
    for (let page = 2; page <= genrePages; page++) {
      urls.push({ loc: buildCanonicalUrl(`/genre/${genre.slug}/page/${page}/`) });
    }
  }

  // Non-thin tags (at least 2 real novels)
  for (const tag of tags) {
    const realCount = tag.novels.filter((n) => !n.data.demoContent).length;
    if (realCount < 2) continue;
    urls.push({ loc: buildCanonicalUrl(`/tag/${tag.slug}/`) });
  }

  // Indexable novels, chapter archives, and chapters
  for (const novel of indexableNovels) {
    urls.push({
      loc: buildCanonicalUrl(`/novel/${novel.data.slug}/`),
      lastmod: novel.effectiveUpdatedAt.toISOString(),
    });

    const archivePages = Math.max(
      1,
      Math.ceil(novel.chapterCount / SITE_CONFIG.pagination.chaptersPerArchivePage),
    );
    for (let page = 1; page <= archivePages; page++) {
      urls.push({
        loc: buildCanonicalUrl(`/novel/${novel.data.slug}/chapters/${page}/`),
        lastmod: novel.effectiveUpdatedAt.toISOString(),
      });
    }

    for (const ch of novel.chapters) {
      urls.push({
        loc: buildCanonicalUrl(`/novel/${novel.data.slug}/chapter/${ch.data.chapterNumber}/`),
        lastmod: ch.data.updatedAt.toISOString(),
      });
    }
  }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) =>
      `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${
        entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''
      }\n  </url>`,
  )
  .join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
