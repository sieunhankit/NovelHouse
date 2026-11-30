import { getReadingHistory } from './storage';

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function initContinueReading() {
  const section = document.querySelector<HTMLElement>('[data-continue-section]');
  const list = document.querySelector<HTMLElement>('[data-continue-list]');
  if (!section || !list) return;

  const history = getReadingHistory().slice(0, 4);
  if (history.length === 0) return;

  list.innerHTML = history
    .map((item) => {
      const pct = Math.min(100, Math.max(0, Math.round((item.scrollRatio || 0) * 100)));
      const href = `/novel/${encodeURIComponent(item.slug)}/chapter/${item.chapterNumber}/`;
      const novelHref = `/novel/${encodeURIComponent(item.slug)}/`;
      return `
        <article class="flex gap-3 p-3 border border-[var(--border)] bg-[var(--surface)] rounded-[var(--radius-sm)]">
          <a href="${href}" class="shrink-0 w-12 aspect-[2/3] overflow-hidden border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--surface-subtle)]">
            <img src="${escapeHtml(item.cover)}" alt="" width="48" height="72" loading="lazy" class="w-full h-full object-cover" />
          </a>
          <div class="min-w-0 flex-1 flex flex-col justify-between">
            <div>
              <h3 class="font-editorial text-sm font-semibold leading-snug truncate">
                <a href="${novelHref}" class="no-underline hover:underline">${escapeHtml(item.title)}</a>
              </h3>
              <p class="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                Ch. ${item.chapterNumber}: ${escapeHtml(item.chapterTitle)}
              </p>
            </div>
            <div class="mt-2 flex items-center justify-between gap-2 text-xs">
              <a href="${href}" class="font-medium text-[var(--accent)] no-underline hover:underline">
                Resume &rarr;
              </a>
              <span class="text-[11px] text-[var(--text-muted)]">${pct}% read</span>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  section.classList.remove('hidden');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContinueReading);
} else {
  initContinueReading();
}
