import { create } from 'zustand';
import { currentHostId } from './hostSession';

export type Theme = 'dark' | 'light';
const key = 'botc.appearance';
const valid = (value: string | null): value is Theme => value === 'dark' || value === 'light';

// Earlier versions kept separate choices for the welcome screen and each location.
// Prefer the current screen's choice when upgrading, then retain it everywhere.
export function readTheme(): Theme {
  let choice: Theme = 'dark';
  try {
    const saved = localStorage.getItem(key);
    if (valid(saved)) return saved;
    const current = currentHostId() ?? 'welcome';
    const prefix = key + '.';
    for (const name of [
      prefix + current,
      prefix + 'welcome',
      ...Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .sort(),
    ]) {
      const old = localStorage.getItem(name);
      if (valid(old)) {
        choice = old;
        break;
      }
    }
    localStorage.setItem(key, choice);
  } catch {
    /* The app can still switch themes in memory. */
  }
  return choice;
}

export const useTheme = create<{ theme: Theme }>(() => ({ theme: 'dark' }));

function applyTheme(theme: Theme) {
  useTheme.setState({ theme });
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#14110f' : '#f5efdf');
}
export function startAppearance() {
  applyTheme(readTheme());
  window.addEventListener('storage', (event) => {
    if (event.key === key && valid(event.newValue)) applyTheme(event.newValue);
  });
}
export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(key, theme);
  } catch {
    /* Keep this session's choice even in private browsing. */
  }
}
