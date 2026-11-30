import { STORAGE_KEYS } from './storage';

function initCatalogControls() {
  const container = document.querySelector<HTMLElement>('[data-catalog-container]');
  if (!container) return;

  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-view-btn]');

  const applyView = (view: 'grid' | 'list') => {
    container.setAttribute('data-view', view);
    try {
      window.localStorage.setItem(STORAGE_KEYS.catalogView, view);
    } catch {}
    buttons.forEach((btn) => {
      const active = btn.getAttribute('data-view-btn') === view;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('bg-[var(--accent-soft)]', active);
      btn.classList.toggle('text-[var(--accent)]', active);
      btn.classList.toggle('text-[var(--text-muted)]', !active);
    });
  };

  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.catalogView);
    if (saved === 'list' || saved === 'grid') {
      applyView(saved);
    }
  } catch {}

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-view-btn') === 'list' ? 'list' : 'grid';
      applyView(target);
    });
  });

  const sortSelect = document.querySelector<HTMLSelectElement>('[data-catalog-sort]');
  const listEl = document.querySelector<HTMLElement>('[data-catalog-list]');
  if (sortSelect && listEl) {
    sortSelect.addEventListener('change', () => {
      const mode = sortSelect.value;
      const items = Array.from(listEl.children) as HTMLElement[];
      items.sort((a, b) => {
        if (mode === 'title') {
          return (a.dataset.sortTitle || '').localeCompare(b.dataset.sortTitle || '');
        }
        if (mode === 'added') {
          return Number(b.dataset.sortAdded || 0) - Number(a.dataset.sortAdded || 0);
        }
        return Number(b.dataset.sortUpdated || 0) - Number(a.dataset.sortUpdated || 0);
      });
      const frag = document.createDocumentFragment();
      for (const el of items) frag.appendChild(el);
      listEl.appendChild(frag);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCatalogControls);
} else {
  initCatalogControls();
}
