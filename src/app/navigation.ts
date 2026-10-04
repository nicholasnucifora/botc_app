import { create } from 'zustand';

/**
 * Screens are chosen from app state, not URLs, so a reload resumes exactly where the
 * Storyteller was and player mode can refuse to be navigated away from. The stack is saved to
 * localStorage on every change.
 *
 * Each push also adds a browser history entry, so the Android back gesture steps back through
 * screens instead of closing the app.
 */
export type SetupStep = 'players' | 'characters' | 'prep' | 'review';

export type Screen =
  | { name: 'home' }
  | { name: 'script'; scriptId: string }
  | { name: 'about' }
  | { name: 'setup'; gameId: string; step: SetupStep };

interface NavigationState {
  stack: Screen[];
  /** Opens a screen on top of the current one. */
  navigate: (screen: Screen) => void;
  /** Swaps the current screen without adding a back step (e.g. switching setup tabs). */
  replace: (screen: Screen) => void;
  /** Clears history and shows a single screen. */
  reset: (screen: Screen) => void;
  /** Go back one screen (same as the Android back gesture). */
  back: () => void;
}

const STORAGE_KEY = 'botc.navigation';
const HOME: Screen = { name: 'home' };

export const useNavigation = create<NavigationState>(() => ({
  stack: loadStack(),
  navigate: (screen) => {
    setStack((s) => [...s, screen]);
    history.pushState(null, '');
  },
  replace: (screen) => setStack((s) => [...s.slice(0, -1), screen]),
  reset: (screen) => setStack(() => [screen]),
  back: () => {
    // Let the browser drive it so its history stays in step; popstate pops our stack.
    if (useNavigation.getState().stack.length > 1) history.back();
  },
}));

export function useCurrentScreen(): Screen {
  return useNavigation((s) => s.stack[s.stack.length - 1]!);
}

/** Call once at startup. */
export function installBackGestureHandler(): void {
  // Recreate the browser history entries for a restored stack, so back still works.
  const depth = useNavigation.getState().stack.length;
  for (let i = 1; i < depth; i++) history.pushState(null, '');

  window.addEventListener('popstate', () => {
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  });
}

function setStack(update: (stack: Screen[]) => Screen[]): void {
  const stack = update(useNavigation.getState().stack);
  useNavigation.setState({ stack });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
  } catch {
    // Storage unavailable (private mode): navigation still works, it just won't survive reloads.
  }
}

function loadStack(): Screen[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (Array.isArray(saved) && saved.length > 0 && saved.every(isScreen)) return saved;
  } catch {
    // Fall through to the home screen.
  }
  return [HOME];
}

function isScreen(value: unknown): value is Screen {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  switch (v.name) {
    case 'home':
    case 'about':
      return true;
    case 'script':
      return typeof v.scriptId === 'string';
    case 'setup':
      return (
        typeof v.gameId === 'string' &&
        ['players', 'characters', 'prep', 'review'].includes(v.step as string)
      );
    default:
      return false;
  }
}
