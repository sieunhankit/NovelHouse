import type { APIRoute } from 'astro';
import { SITE_CONFIG } from '@config/site';

export const GET: APIRoute = async () => {
  const lines = SITE_CONFIG.allowIndexing
    ? [
        'User-agent: *',
        'Allow: /',
        'Disallow: /search/',
        'Disallow: /library/',
        'Disallow: /pagefind/',
        '',
        `Sitemap: ${SITE_CONFIG.siteUrl}/sitemap.xml`,
      ]
    : [
        '# Indexing is disabled on preview/development deployments.',
        '# Set PUBLIC_ALLOW_INDEXING=true in production when verified content is ready.',
        'User-agent: *',
        'Disallow: /',
      ];

  return new Response(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
