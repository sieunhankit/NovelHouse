import { getNovelHistory, isBookmarked, toggleBookmark } from './storage';

function initNovelActions() {
  const root = document.querySelector<HTMLElement>('[data-novel-meta]');
  if (!root) return;

  const slug = root.dataset.slug || '';
  const title = root.dataset.title || '';
  const author = root.dataset.author || '';
  const cover = root.dataset.cover || '';
  if (!slug) return;

  // Hydrate bookmark toggle
  const bookmarkBtn = document.querySelector<HTMLButtonElement>('[data-bookmark-btn]');
  if (bookmarkBtn) {
    const syncBookmarkUi = (saved: boolean) => {
      bookmarkBtn.setAttribute('aria-pressed', String(saved));
      bookmarkBtn.textContent = saved ? 'In Library ✓' : 'Bookmark';
      bookmarkBtn.classList.toggle('bg-[var(--accent-soft)]', saved);
      bookmarkBtn.classList.toggle('border-[var(--accent)]', saved);
      bookmarkBtn.classList.toggle('text-[var(--accent)]', saved);
    };

    syncBookmarkUi(isBookmarked(slug));

    bookmarkBtn.addEventListener('click', () => {
      const nowSaved = toggleBookmark({ slug, title, author, cover });
      syncBookmarkUi(nowSaved);
    });
  }

  // Hydrate Continue Reading button if reading history exists for this novel
  const continueLink = document.querySelector<HTMLAnchorElement>('[data-continue-link]');
  if (continueLink) {
    const history = getNovelHistory(slug);
    if (history) {
      continueLink.href = `/novel/${slug}/chapter/${history.chapterNumber}/`;
      continueLink.textContent = `Continue Ch. ${history.chapterNumber}`;
      continueLink.classList.remove('hidden');
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initNovelActions);
} else {
  initNovelActions();
}
