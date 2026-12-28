import { currentHostId } from './hostSession';

export type Theme = 'dark' | 'light';
const key = () => 'botc.appearance.' + (currentHostId() ?? 'welcome');

export function readTheme(): Theme {
  try {
    return localStorage.getItem(key()) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#14110f' : '#f5efdf');
}
export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(key(), theme);
  } catch {
    /* Keep this session's choice even in private browsing. */
  }
}
