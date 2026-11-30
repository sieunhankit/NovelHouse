import {
  DEFAULT_READER_PREFS,
  getNovelHistory,
  getReaderPreferences,
  saveReaderPreferences,
  setSiteTheme,
  upsertReadingHistory,
  type ReaderPreferences,
} from './storage';

const WIDTH_MAP: Record<ReaderPreferences['width'], string> = {
  narrow: '58ch',
  comfortable: '68ch',
  wide: '78ch',
};

const FONT_MAP: Record<ReaderPreferences['fontFamily'], string> = {
  serif: 'var(--font-serif)',
  humanist: 'var(--font-humanist)',
  sans: 'var(--font-sans)',
};

function applyPreferences(prefs: ReaderPreferences) {
  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.theme);
  root.style.setProperty('--reader-size', `${prefs.fontSize}px`);
  root.style.setProperty('--reader-leading', String(prefs.lineHeight));
  root.style.setProperty('--reader-font', FONT_MAP[prefs.fontFamily]);
  root.style.setProperty('--reader-measure', WIDTH_MAP[prefs.width]);

  // Keep global light/dark toggle consistent when choosing light or dark
  if (prefs.theme === 'light' || prefs.theme === 'dark') {
    setSiteTheme(prefs.theme);
  }
}

function syncControls(prefs: ReaderPreferences) {
  const sizeValue = document.querySelector<HTMLElement>('[data-pref-size-value]');
  if (sizeValue) sizeValue.textContent = `${prefs.fontSize}px`;

  const lhValue = document.querySelector<HTMLElement>('[data-pref-lh-value]');
  if (lhValue) lhValue.textContent = prefs.lineHeight.toFixed(2);

  document.querySelectorAll<HTMLButtonElement>('[data-pref-theme]').forEach((btn) => {
    const active = btn.dataset.prefTheme === prefs.theme;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-[var(--accent)]', active);
    btn.classList.toggle('text-[var(--accent-ink)]', active);
    btn.classList.toggle('border-[var(--accent)]', active);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pref-font]').forEach((btn) => {
    const active = btn.dataset.prefFont === prefs.fontFamily;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-[var(--accent)]', active);
    btn.classList.toggle('text-[var(--accent-ink)]', active);
    btn.classList.toggle('border-[var(--accent)]', active);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pref-width]').forEach((btn) => {
    const active = btn.dataset.prefWidth === prefs.width;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-[var(--accent)]', active);
    btn.classList.toggle('text-[var(--accent-ink)]', active);
    btn.classList.toggle('border-[var(--accent)]', active);
  });
}

function getScrollRatio(): number {
  const article = document.querySelector<HTMLElement>('[data-chapter-article]');
  if (!article) {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    return scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
  }
  const rect = article.getBoundingClientRect();
  const articleTop = window.scrollY + rect.top;
  const articleHeight = article.offsetHeight;
  const maxScroll = Math.max(1, articleHeight - window.innerHeight * 0.65);
  const progress = (window.scrollY - articleTop + window.innerHeight * 0.25) / maxScroll;
  return Math.min(1, Math.max(0, progress));
}

function initReader() {
  const metaEl = document.querySelector<HTMLElement>('[data-reader-meta]');
  if (!metaEl) return;

  const slug = metaEl.dataset.slug || '';
  const title = metaEl.dataset.title || '';
  const author = metaEl.dataset.author || '';
  const cover = metaEl.dataset.cover || '';
  const chapterNumber = Number.parseInt(metaEl.dataset.chapterNumber || '1', 10);
  const chapterTitle = metaEl.dataset.chapterTitle || '';
  const totalChapters = Number.parseInt(metaEl.dataset.totalChapters || '1', 10);
  const prevUrl = metaEl.dataset.prevUrl || '';
  const nextUrl = metaEl.dataset.nextUrl || '';

  // 1. Reader Preferences
  let prefs = getReaderPreferences();
  applyPreferences(prefs);
  syncControls(prefs);

  const updatePrefs = (patch: Partial<ReaderPreferences>) => {
    prefs = { ...prefs, ...patch };
    applyPreferences(prefs);
    saveReaderPreferences(prefs);
    syncControls(prefs);
  };

  document.querySelectorAll<HTMLButtonElement>('[data-pref-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.prefTheme as ReaderPreferences['theme'];
      if (val) updatePrefs({ theme: val });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pref-font]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.prefFont as ReaderPreferences['fontFamily'];
      if (val) updatePrefs({ fontFamily: val });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pref-width]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.prefWidth as ReaderPreferences['width'];
      if (val) updatePrefs({ width: val });
    });
  });

  document.querySelector<HTMLButtonElement>('[data-pref-size-dec]')?.addEventListener('click', () => {
    updatePrefs({ fontSize: Math.max(15, prefs.fontSize - 1) });
  });
  document.querySelector<HTMLButtonElement>('[data-pref-size-inc]')?.addEventListener('click', () => {
    updatePrefs({ fontSize: Math.min(26, prefs.fontSize + 1) });
  });

  document.querySelector<HTMLButtonElement>('[data-pref-lh-dec]')?.addEventListener('click', () => {
    updatePrefs({ lineHeight: Math.max(1.4, Math.round((prefs.lineHeight - 0.1) * 100) / 100) });
  });
  document.querySelector<HTMLButtonElement>('[data-pref-lh-inc]')?.addEventListener('click', () => {
    updatePrefs({ lineHeight: Math.min(2.2, Math.round((prefs.lineHeight + 0.1) * 100) / 100) });
  });

  document.querySelector<HTMLButtonElement>('[data-pref-reset]')?.addEventListener('click', () => {
    updatePrefs({ ...DEFAULT_READER_PREFS });
  });

  // Settings drawer toggle
  const settingsToggle = document.querySelector<HTMLButtonElement>('[data-reader-settings-toggle]');
  const settingsPanel = document.querySelector<HTMLElement>('[data-reader-settings-panel]');
  if (settingsToggle && settingsPanel) {
    settingsToggle.addEventListener('click', () => {
      const open = settingsPanel.classList.toggle('hidden') === false;
      settingsToggle.setAttribute('aria-expanded', String(open));
    });
  }

  // 2. Chapter Selector dropdowns (standard full-document navigation)
  document.querySelectorAll<HTMLSelectElement>('[data-chapter-select]').forEach((sel) => {
    sel.addEventListener('change', () => {
      if (sel.value) {
        window.location.href = sel.value;
      }
    });
  });

  // 3. Keyboard Navigation (Left/Right arrows for Previous/Next chapter)
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;

    if (e.key === 'ArrowLeft' && prevUrl) {
      window.location.href = prevUrl;
    } else if (e.key === 'ArrowRight' && nextUrl) {
      window.location.href = nextUrl;
    }
  });

  // 4. Restore previous reading position if returning to the same chapter
  const prior = getNovelHistory(slug);
  if (
    prior &&
    prior.chapterNumber === chapterNumber &&
    prior.scrollRatio > 0.05 &&
    prior.scrollRatio < 0.96 &&
    !window.location.hash
  ) {
    window.requestAnimationFrame(() => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable > 200) {
        window.scrollTo({ top: Math.round(scrollable * prior.scrollRatio), behavior: 'instant' as ScrollBehavior });
      }
    });
  }

  // 5. Reading Progress Indicator + Throttled Reading History Save
  const progressBar = document.querySelector<HTMLElement>('[data-reading-progress]');
  const progressLabel = document.querySelector<HTMLElement>('[data-reading-progress-text]');
  let saveTimer: number | null = null;

  const persistProgress = () => {
    const ratio = getScrollRatio();
    if (progressBar) {
      progressBar.style.width = `${Math.round(ratio * 100)}%`;
    }
    if (progressLabel) {
      progressLabel.textContent = `${Math.round(ratio * 100)}%`;
    }
    upsertReadingHistory({
      slug,
      title,
      author,
      cover,
      chapterNumber,
      chapterTitle,
      totalChapters,
      scrollRatio: Math.round(ratio * 1000) / 1000,
    });
  };

  persistProgress();

  window.addEventListener(
    'scroll',
    () => {
      const ratio = getScrollRatio();
      if (progressBar) {
        progressBar.style.width = `${Math.round(ratio * 100)}%`;
      }
      if (progressLabel) {
        progressLabel.textContent = `${Math.round(ratio * 100)}%`;
      }
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(persistProgress, 450);
    },
    { passive: true },
  );

  window.addEventListener('pagehide', persistProgress);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initReader);
} else {
  initReader();
}
