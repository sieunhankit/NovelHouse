export interface BookmarkRecord {
  slug: string;
  title: string;
  author: string;
  cover: string;
  addedAt: number;
}

export interface ReadingHistoryRecord {
  slug: string;
  title: string;
  author: string;
  cover: string;
  chapterNumber: number;
  chapterTitle: string;
  totalChapters?: number;
  scrollRatio: number;
  updatedAt: number;
}

export interface ReaderPreferences {
  theme: 'light' | 'dark' | 'sepia';
  fontSize: number;
  lineHeight: number;
  fontFamily: 'serif' | 'humanist' | 'sans';
  width: 'narrow' | 'comfortable' | 'wide';
}

export const STORAGE_KEYS = {
  theme: 'nh_theme',
  readerPrefs: 'nh_reader_prefs',
  bookmarks: 'nh_bookmarks',
  history: 'nh_history',
  catalogView: 'nh_catalog_view',
} as const;

export const DEFAULT_READER_PREFS: ReaderPreferences = {
  theme: 'light',
  fontSize: 19,
  lineHeight: 1.78,
  fontFamily: 'serif',
  width: 'comfortable',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function getSiteTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function setSiteTheme(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {}
  document.documentElement.setAttribute('data-theme', theme);
}

export function getReaderPreferences(): ReaderPreferences {
  const saved = safeReadJson<Partial<ReaderPreferences>>(STORAGE_KEYS.readerPrefs, {});
  const siteTheme = getSiteTheme();
  return {
    theme:
      saved.theme === 'light' || saved.theme === 'dark' || saved.theme === 'sepia'
        ? saved.theme
        : siteTheme,
    fontSize:
      typeof saved.fontSize === 'number' && saved.fontSize >= 15 && saved.fontSize <= 26
        ? saved.fontSize
        : DEFAULT_READER_PREFS.fontSize,
    lineHeight:
      typeof saved.lineHeight === 'number' && saved.lineHeight >= 1.4 && saved.lineHeight <= 2.2
        ? saved.lineHeight
        : DEFAULT_READER_PREFS.lineHeight,
    fontFamily:
      saved.fontFamily === 'serif' || saved.fontFamily === 'humanist' || saved.fontFamily === 'sans'
        ? saved.fontFamily
        : DEFAULT_READER_PREFS.fontFamily,
    width:
      saved.width === 'narrow' || saved.width === 'comfortable' || saved.width === 'wide'
        ? saved.width
        : DEFAULT_READER_PREFS.width,
  };
}

export function saveReaderPreferences(prefs: ReaderPreferences): void {
  safeWriteJson(STORAGE_KEYS.readerPrefs, prefs);
}

export function getBookmarks(): BookmarkRecord[] {
  const items = safeReadJson<BookmarkRecord[]>(STORAGE_KEYS.bookmarks, []);
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.slug === 'string' && typeof item.title === 'string')
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

export function isBookmarked(slug: string): boolean {
  return getBookmarks().some((item) => item.slug === slug);
}

export function toggleBookmark(record: Omit<BookmarkRecord, 'addedAt'>): boolean {
  const current = getBookmarks();
  const exists = current.some((item) => item.slug === record.slug);
  if (exists) {
    const next = current.filter((item) => item.slug !== record.slug);
    safeWriteJson(STORAGE_KEYS.bookmarks, next);
    return false;
  }
  const next: BookmarkRecord[] = [{ ...record, addedAt: Date.now() }, ...current].slice(0, 200);
  safeWriteJson(STORAGE_KEYS.bookmarks, next);
  return true;
}

export function removeBookmark(slug: string): void {
  const next = getBookmarks().filter((item) => item.slug !== slug);
  safeWriteJson(STORAGE_KEYS.bookmarks, next);
}

export function getReadingHistory(): ReadingHistoryRecord[] {
  const items = safeReadJson<ReadingHistoryRecord[]>(STORAGE_KEYS.history, []);
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        typeof item.slug === 'string' &&
        typeof item.chapterNumber === 'number' &&
        item.chapterNumber > 0,
    )
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function getNovelHistory(slug: string): ReadingHistoryRecord | undefined {
  return getReadingHistory().find((item) => item.slug === slug);
}

export function upsertReadingHistory(record: Omit<ReadingHistoryRecord, 'updatedAt'>): void {
  const current = getReadingHistory().filter((item) => item.slug !== record.slug);
  const next: ReadingHistoryRecord[] = [
    { ...record, updatedAt: Date.now() },
    ...current,
  ].slice(0, 100);
  safeWriteJson(STORAGE_KEYS.history, next);
}

export function removeHistoryEntry(slug: string): void {
  const next = getReadingHistory().filter((item) => item.slug !== slug);
  safeWriteJson(STORAGE_KEYS.history, next);
}

export function clearReadingHistory(): void {
  safeWriteJson(STORAGE_KEYS.history, []);
}
