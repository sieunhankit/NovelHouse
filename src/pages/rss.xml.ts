import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { SITE_CONFIG } from '@config/site';
import { getLatestChapterUpdates } from '@lib/catalog';

export const GET: APIRoute = async (context) => {
  const updates = await getLatestChapterUpdates(40);
  const site = context.site ?? new URL(SITE_CONFIG.siteUrl);

  return rss({
    title: `${SITE_CONFIG.brandName} — Latest Chapters`,
    description: SITE_CONFIG.description,
    site,
    items: updates.map(({ novel, chapter }) => ({
      title: `${novel.data.title} — Chapter ${chapter.data.chapterNumber}: ${chapter.data.title}`,
      pubDate: chapter.data.publishedAt,
      description: `Read Chapter ${chapter.data.chapterNumber} (${chapter.data.title}) of ${novel.data.title} by ${novel.data.author}.`,
      link: `/novel/${novel.data.slug}/chapter/${chapter.data.chapterNumber}/`,
      categories: novel.data.genres,
    })),
    customData: `<language>${SITE_CONFIG.language}</language>`,
  });
};
