import {
  clearReadingHistory,
  getBookmarks,
  getReadingHistory,
  removeBookmark,
  removeHistoryEntry,
} from './storage';

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatRelative(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

function renderLibrary() {
  const bookmarksHost = document.querySelector<HTMLElement>('[data-library-bookmarks]');
  const historyHost = document.querySelector<HTMLElement>('[data-library-history]');
  const clearBtn = document.querySelector<HTMLButtonElement>('[data-clear-history]');
  if (!bookmarksHost || !historyHost) return;

  const bookmarks = getBookmarks();
  const history = getReadingHistory();
  const historyBySlug = new Map(history.map((item) => [item.slug, item]));

  if (bookmarks.length === 0) {
    bookmarksHost.innerHTML = `
      <div class="border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
        You have not bookmarked any novels yet. Open any title and select <strong>Bookmark</strong> to save it here in your browser.
      </div>
    `;
  } else {
    bookmarksHost.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${bookmarks
          .map((item) => {
            const hist = historyBySlug.get(item.slug);
            const novelHref = `/novel/${encodeURIComponent(item.slug)}/`;
            const resumeHref = hist
              ? `/novel/${encodeURIComponent(item.slug)}/chapter/${hist.chapterNumber}/`
              : novelHref;
            return `
              <article class="flex gap-3.5 p-3.5 border border-[var(--border)] bg-[var(--surface)] rounded-[var(--radius-sm)]">
                <a href="${novelHref}" class="shrink-0 w-16 aspect-[2/3] overflow-hidden border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--surface-subtle)]">
                  <img src="${escapeHtml(item.cover)}" alt="" width="64" height="96" loading="lazy" class="w-full h-full object-cover" />
                </a>
                <div class="min-w-0 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 class="font-editorial text-base font-semibold leading-snug">
                      <a href="${novelHref}" class="no-underline hover:underline">${escapeHtml(item.title)}</a>
                    </h3>
                    <p class="mt-0.5 text-xs text-[var(--text-muted)]">${escapeHtml(item.author)}</p>
                    ${
                      hist
                        ? `<p class="mt-1.5 text-xs text-[var(--accent)]">Last read: Ch. ${hist.chapterNumber}</p>`
                        : `<p class="mt-1.5 text-xs text-[var(--text-muted)]">Saved ${formatRelative(item.addedAt)}</p>`
                    }
                  </div>
                  <div class="mt-3 flex items-center justify-between gap-2 text-xs">
                    <a href="${resumeHref}" class="font-medium text-[var(--accent)] no-underline hover:underline">
                      ${hist ? `Continue Ch. ${hist.chapterNumber} &rarr;` : 'Open novel &rarr;'}
                    </a>
                    <button
                      type="button"
                      data-remove-bookmark="${escapeHtml(item.slug)}"
                      class="text-[var(--text-muted)] hover:text-[var(--text)] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  if (clearBtn) {
    clearBtn.classList.toggle('hidden', history.length === 0);
  }

  if (history.length === 0) {
    historyHost.innerHTML = `
      <div class="border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
        No reading history recorded on this device yet. Your progress is saved automatically in your browser as you read chapters.
      </div>
    `;
  } else {
    historyHost.innerHTML = `
      <div class="border-t border-[var(--border)]">
        ${history
          .map((item) => {
            const pct = Math.min(100, Math.max(0, Math.round((item.scrollRatio || 0) * 100)));
            const chHref = `/novel/${encodeURIComponent(item.slug)}/chapter/${item.chapterNumber}/`;
            const novelHref = `/novel/${encodeURIComponent(item.slug)}/`;
            return `
              <div class="py-3.5 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-baseline gap-x-2">
                    <a href="${novelHref}" class="font-editorial text-base font-semibold no-underline hover:underline">
                      ${escapeHtml(item.title)}
                    </a>
                    <span class="text-xs text-[var(--text-muted)]">by ${escapeHtml(item.author)}</span>
                  </div>
                  <p class="mt-0.5 text-xs text-[var(--text-muted)]">
                    Chapter ${item.chapterNumber}: ${escapeHtml(item.chapterTitle)} &middot; ${pct}% read &middot; ${formatRelative(item.updatedAt)}
                  </p>
                </div>
                <div class="flex items-center gap-3 shrink-0 text-xs">
                  <a href="${chHref}" class="btn min-h-[2rem] py-1 px-3 text-xs">Resume &rarr;</a>
                  <button
                    type="button"
                    data-remove-history="${escapeHtml(item.slug)}"
                    class="text-[var(--text-muted)] hover:text-[var(--text)] underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  bookmarksHost.querySelectorAll<HTMLButtonElement>('[data-remove-bookmark]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.removeBookmark;
      if (slug) {
        removeBookmark(slug);
        renderLibrary();
      }
    });
  });

  historyHost.querySelectorAll<HTMLButtonElement>('[data-remove-history]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.removeHistory;
      if (slug) {
        removeHistoryEntry(slug);
        renderLibrary();
      }
    });
  });
}

function initLibrary() {
  renderLibrary();

  const clearBtn = document.querySelector<HTMLButtonElement>('[data-clear-history]');
  clearBtn?.addEventListener('click', () => {
    clearReadingHistory();
    renderLibrary();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLibrary);
} else {
  initLibrary();
}
