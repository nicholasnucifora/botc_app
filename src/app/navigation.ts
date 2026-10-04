import { create } from 'zustand';

/**
 * Screens are chosen from app state, not URLs, so a reload can resume exactly where the
 * Storyteller was and player mode can refuse to be navigated away from.
 *
 * Each in-app navigation also pushes a browser history entry, so the Android back gesture
 * steps back through screens instead of closing the app.
 */
export type Screen = { name: 'home' } | { name: 'script'; scriptId: string } | { name: 'about' };

interface NavigationState {
  stack: Screen[];
  navigate: (screen: Screen) => void;
  /** Go back one screen (same as the Android back gesture). */
  back: () => void;
}

export const useNavigation = create<NavigationState>(() => ({
  stack: [{ name: 'home' }],
  navigate: (screen) => {
    useNavigation.setState((s) => ({ stack: [...s.stack, screen] }));
    history.pushState({ depth: useNavigation.getState().stack.length }, '');
  },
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
  window.addEventListener('popstate', () => {
    useNavigation.setState((s) => (s.stack.length > 1 ? { stack: s.stack.slice(0, -1) } : s));
  });
}
