/**
 * Centralized brand, identity, pagination, and publishing configuration.
 * Rename the site globally by updating values in this single file.
 */

export const SITE_CONFIG = {
  brandName: 'Novelhouse',
  shortName: 'Novelhouse',
  tagline: 'An independent digital library of serialized fiction and classic literature.',
  description:
    'Read original serialized web novels, public-domain classics, and licensed editions in a calm, distraction-free editorial reading environment.',
  language: 'en',
  locale: 'en_US',
  siteUrl: (import.meta.env.PUBLIC_SITE_URL || 'https://novelhouse.example.com').replace(/\/+$/, ''),
  /**
   * Preview deployments and development builds default to noindex.
   * Set PUBLIC_ALLOW_INDEXING=true only when publishing verified production content.
   */
  allowIndexing: import.meta.env.PUBLIC_ALLOW_INDEXING === 'true',
  contactEmail: 'editorial@novelhouse.example.com',
  copyrightEmail: 'rights@novelhouse.example.com',
  publisherLocation: 'United States & European Union readership',
  pagination: {
    novelsPerPage: 24,
    chaptersPerArchivePage: 20,
    novelDetailChapterPreview: 12,
    latestUpdatesLimit: 40,
  },
  hostingLimits: {
    /**
     * Configurable static file-count warning thresholds.
     * Cloudflare Pages free/paid has a 20,000 file limit per deployment.
     * Vercel static output limits vary by plan.
     */
    cloudflarePagesMaxFiles: 20000,
    vercelWarningFiles: 15000,
    warningThresholdRatio: 0.75,
  },
  budgets: {
    chapterHtmlGzipKb: 50,
    readerJsGzipKb: 30,
    chapterTransferKb: 150,
    coverImageMaxKb: 80,
  },
} as const;

export const NAV_LINKS = [
  { label: 'Browse', href: '/novels/' },
  { label: 'Originals', href: '/originals/' },
  { label: 'Classics', href: '/classics/' },
  { label: 'Genres', href: '/genres/' },
  { label: 'Search', href: '/search/' },
  { label: 'Library', href: '/library/' },
] as const;

export const FOOTER_DISCOVERY_LINKS = [
  { label: 'All Novels', href: '/novels/' },
  { label: 'Latest Updates', href: '/latest/' },
  { label: 'Original Fiction', href: '/originals/' },
  { label: 'Classic Literature', href: '/classics/' },
  { label: 'Completed Works', href: '/completed/' },
  { label: 'Genres', href: '/genres/' },
  { label: 'Tags', href: '/tags/' },
  { label: 'RSS Feed', href: '/rss.xml' },
] as const;

export const FOOTER_LEGAL_LINKS = [
  { label: 'About', href: '/about/' },
  { label: 'Editorial Policy', href: '/editorial-policy/' },
  { label: 'Copyright & Takedown', href: '/copyright/' },
  { label: 'Privacy Policy', href: '/privacy/' },
  { label: 'Terms of Use', href: '/terms/' },
  { label: 'Contact', href: '/contact/' },
] as const;

export const SOURCE_TYPE_LABELS = {
  original: 'Original Fiction',
  'ai-assisted-original': 'AI-Assisted Original',
  'public-domain': 'Public Domain Classic',
  licensed: 'Licensed Edition',
} as const;

export const STATUS_LABELS = {
  ongoing: 'Ongoing',
  completed: 'Completed',
  hiatus: 'Hiatus',
} as const;
