interface PagefindResultData {
  url: string;
  excerpt: string;
  meta: Record<string, string>;
  filters: Record<string, string[]>;
}

interface PagefindSearchResult {
  id: string;
  data: () => Promise<PagefindResultData>;
}

interface PagefindModule {
  init?: () => Promise<void>;
  options?: (opts: Record<string, unknown>) => Promise<void>;
  filters: () => Promise<Record<string, Record<string, number>>>;
  search: (
    query: string | null,
    options?: { filters?: Record<string, string[]> },
  ) => Promise<{ results: PagefindSearchResult[] }>;
}

let pagefindPromise: Promise<PagefindModule> | null = null;

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function loadPagefind(): Promise<PagefindModule> {
  if (!pagefindPromise) {
    const modulePath = '/pagefind/pagefind.js';
    pagefindPromise = import(/* @vite-ignore */ modulePath).then(async (mod: PagefindModule) => {
      if (typeof mod.init === 'function') {
        await mod.init();
      }
      return mod;
    });
  }
  return pagefindPromise;
}

function initSearch() {
  const form = document.querySelector<HTMLFormElement>('[data-search-form]');
  const input = document.querySelector<HTMLInputElement>('[data-search-input]');
  const statusEl = document.querySelector<HTMLElement>('[data-search-status]');
  const resultsEl = document.querySelector<HTMLElement>('[data-search-results]');
  const emptyEl = document.querySelector<HTMLElement>('[data-search-empty]');
  const genreSelect = document.querySelector<HTMLSelectElement>('[data-filter-genre]');
  const sourceSelect = document.querySelector<HTMLSelectElement>('[data-filter-source]');
  const statusSelect = document.querySelector<HTMLSelectElement>('[data-filter-status]');
  const clearBtn = document.querySelector<HTMLButtonElement>('[data-search-clear]');

  if (!form || !input || !statusEl || !resultsEl || !emptyEl) return;

  let filtersLoaded = false;
  let debounceTimer: number | null = null;

  const populateFilters = async (pf: PagefindModule) => {
    if (filtersLoaded) return;
    filtersLoaded = true;
    try {
      const available = await pf.filters();
      const fillSelect = (select: HTMLSelectElement | null, key: string, defaultLabel: string) => {
        if (!select || !available[key]) return;
        const currentVal = select.value;
        const entries = Object.entries(available[key]).sort((a, b) => a[0].localeCompare(b[0]));
        select.innerHTML = `<option value="">${defaultLabel}</option>` +
          entries
            .map(
              ([name, count]) =>
                `<option value="${escapeHtml(name)}">${escapeHtml(name)} (${count})</option>`,
            )
            .join('');
        if (currentVal) select.value = currentVal;
      };
      fillSelect(genreSelect, 'genre', 'All genres');
      fillSelect(sourceSelect, 'source', 'All sources');
      fillSelect(statusSelect, 'status', 'All statuses');
    } catch {
      // Ignore if filters are not available
    }
  };

  const runSearch = async () => {
    const query = input.value.trim();
    const filters: Record<string, string[]> = {};
    if (genreSelect?.value) filters.genre = [genreSelect.value];
    if (sourceSelect?.value) filters.source = [sourceSelect.value];
    if (statusSelect?.value) filters.status = [statusSelect.value];

    const hasFilters = Object.keys(filters).length > 0;
    clearBtn?.classList.toggle('hidden', !query && !hasFilters);

    if (!query && !hasFilters) {
      resultsEl.innerHTML = '';
      statusEl.textContent = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    statusEl.textContent = 'Searching library…';

    try {
      const pf = await loadPagefind();
      await populateFilters(pf);
      const search = await pf.search(query || null, hasFilters ? { filters } : undefined);
      const total = search.results.length;

      if (total === 0) {
        statusEl.textContent = 'No matching novels found.';
        resultsEl.innerHTML = `
          <div class="border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--text-muted)]">
            No titles matched your current query and filters. Try broadening your terms or clearing a filter.
          </div>
        `;
        return;
      }

      statusEl.textContent = `Showing ${Math.min(total, 24)} of ${total} matching ${total === 1 ? 'novel' : 'novels'}.`;

      const slice = search.results.slice(0, 24);
      const items = await Promise.all(slice.map((r) => r.data()));

      resultsEl.innerHTML = `
        <div class="border-t border-[var(--border)]">
          ${items
            .map((item) => {
              const title = item.meta.title || 'Untitled';
              const author = item.meta.author || '';
              const cover = item.meta.image || '';
              const source = item.meta.source || '';
              const status = item.meta.status || '';
              const chapters = item.meta.chapters || '';
              return `
                <article class="py-4 border-b border-[var(--border)] flex gap-4 items-start">
                  ${
                    cover
                      ? `<a href="${escapeHtml(item.url)}" class="shrink-0 w-16 aspect-[2/3] overflow-hidden border border-[var(--border)] rounded-[var(--radius-sm)] bg-[var(--surface-subtle)]">
                          <img src="${escapeHtml(cover)}" alt="" width="64" height="96" loading="lazy" class="w-full h-full object-cover" />
                        </a>`
                      : ''
                  }
                  <div class="min-w-0 flex-1">
                    <h2 class="font-editorial text-lg font-semibold leading-snug">
                      <a href="${escapeHtml(item.url)}" class="no-underline hover:underline">${escapeHtml(title)}</a>
                    </h2>
                    <p class="mt-0.5 text-xs text-[var(--text-muted)]">
                      ${author ? `By ${escapeHtml(author)}` : ''}
                      ${source ? ` &middot; ${escapeHtml(source)}` : ''}
                      ${status ? ` &middot; ${escapeHtml(status)}` : ''}
                      ${chapters ? ` &middot; ${escapeHtml(chapters)}` : ''}
                    </p>
                    <p class="mt-2 text-sm text-[var(--text-muted)] leading-relaxed">${item.excerpt}</p>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
    } catch {
      statusEl.textContent =
        'Search index unavailable in development preview. Run `npm run build` and `npm run preview` to query the generated Pagefind index.';
      resultsEl.innerHTML = '';
    }
  };

  const scheduleSearch = () => {
    if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(runSearch, 180);
  };

  // Lazy-load filter facets only when the user focuses/interacts with search controls
  const ensureFacets = async () => {
    if (filtersLoaded) return;
    try {
      const pf = await loadPagefind();
      await populateFilters(pf);
    } catch {}
  };

  input.addEventListener('focus', ensureFacets, { once: true });
  genreSelect?.addEventListener('focus', ensureFacets, { once: true });
  sourceSelect?.addEventListener('focus', ensureFacets, { once: true });
  statusSelect?.addEventListener('focus', ensureFacets, { once: true });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch();
  });

  input.addEventListener('input', scheduleSearch);
  genreSelect?.addEventListener('change', runSearch);
  sourceSelect?.addEventListener('change', runSearch);
  statusSelect?.addEventListener('change', runSearch);

  clearBtn?.addEventListener('click', () => {
    input.value = '';
    if (genreSelect) genreSelect.value = '';
    if (sourceSelect) sourceSelect.value = '';
    if (statusSelect) statusSelect.value = '';
    runSearch();
  });

  // Support `?q=` query parameter (e.g. from OpenSearch / browser search)
  const params = new URLSearchParams(window.location.search);
  const initialQ = params.get('q');
  if (initialQ) {
    input.value = initialQ;
    runSearch();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSearch);
} else {
  initSearch();
}
