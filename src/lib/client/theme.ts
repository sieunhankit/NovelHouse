import { getSiteTheme, setSiteTheme } from './storage';

function syncToggleLabels() {
  const current = document.documentElement.getAttribute('data-theme') || getSiteTheme();
  const isDark = current === 'dark';
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    const label = btn.querySelector<HTMLElement>('[data-theme-label]');
    if (label) {
      label.textContent = isDark ? 'Light' : 'Dark';
    }
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
  });
}

function initThemeToggle() {
  syncToggleLabels();
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
      setSiteTheme(next);
      syncToggleLabels();
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initThemeToggle);
} else {
  initThemeToggle();
}
