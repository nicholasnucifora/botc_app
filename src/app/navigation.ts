import { create } from 'zustand';
import { findCharacter } from '../data/characters';
import { isSelectedSession } from './hostSession';

/**
 * Screens are chosen from app state, not URLs, so a reload resumes exactly where the
 * Storyteller was and player mode can refuse to be navigated away from. The stack is saved to
 * localStorage on every change.
 *
 * Each push also adds a browser history entry, so the Android back gesture steps back through
 * screens instead of closing the app.
 */
export type SetupStep = 'bag' | 'grimoire' | 'prep' | 'review';

export type Screen =
  | { name: 'home' }
  | { name: 'script'; scriptId: string }
  | { name: 'scriptBuilder'; from?: string; importing?: boolean }
  /** Bags prepared ahead of time for a script. */
  | { name: 'bags'; scriptId: string }
  | { name: 'about' }
  /**
   * The Storyteller's guide, opened at a part ("characters", "running", "bags", or a script's id
   * for its bags), with a script's characters first and open (the game being played).
   */
  | { name: 'guide'; open?: string; scriptId?: string }
  | { name: 'characterGuide'; characterId: string; scriptId?: string }
  | { name: 'players' }
  | { name: 'settings' }
  /** Stats from every finished game. */
  | { name: 'stats' }
  | { name: 'setup'; gameId: string; step: SetupStep }
  | { name: 'game'; gameId: string }
  /** A finished game, looked back over: who was who, and everything that happened. */
  | { name: 'recap'; gameId: string }
  /** The same, one thing at a time, with the grimoire as it was. */
  | { name: 'recapSteps'; gameId: string }
  /** Moving a finished game to another host: finding its people on that host's players list. */
  | { name: 'move'; gameId: string; hostId: string }
  /** Handing out characters on the phone, seat by seat. */
  | { name: 'handout'; gameId: string };

interface NavigationState {
  stack: Screen[];
  /**
   * True while the phone is with a player: the back gesture is swallowed so they can't leave
   * player mode.
   */
  locked: boolean;
  setLocked: (locked: boolean) => void;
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
  stack: savedStack(readSaved()),
  locked: false,
  setLocked: (locked) => {
    if (locked === useNavigation.getState().locked) return;
    // A spare history entry guarantees the back gesture has something to consume, so it can't
    // close the app while a player holds the phone.
    if (locked) history.pushState(null, '');
    useNavigation.setState({ locked });
  },
  navigate: (screen) => {
    setStack((s) => [...s, screen]);
    history.pushState(null, '');
  },
  replace: (screen) => setStack((s) => [...s.slice(0, -1), screen]),
  reset: (screen) => setStack(() => [screen]),
  back: () => {
    // Let the browser drive it so its history stays in step; popstate pops our stack.
    const { stack, locked } = useNavigation.getState();
    if (stack.length > 1 && !locked) history.back();
  },
}));

/** Forgets where the app was, ready for another host's screens. */
export function clearSavedNavigation(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was saved.
  }
}

/** Call once at startup. */
export function installBackGestureHandler(): void {
  // Recreate the browser history entries for a restored stack, so back still works.
  const depth = useNavigation.getState().stack.length;
  for (let i = 1; i < depth; i++) history.pushState(null, '');

  window.addEventListener('popstate', () => {
    if (useNavigation.getState().locked) {
      // Player mode: undo the back gesture by re-adding the history entry it consumed.
      history.pushState(null, '');
      return;
    }
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  });
}

function setStack(update: (stack: Screen[]) => Screen[]): void {
  const stack = update(useNavigation.getState().stack);
  useNavigation.setState({ stack });
  if (!isSelectedSession()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stack));
  } catch {
    // Storage unavailable (private mode): navigation still works, it just won't survive reloads.
  }
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The screens that were open, from how they were saved: home if that can't be made out. */
export function savedStack(saved: string | null): Screen[] {
  try {
    const stack: unknown = JSON.parse(saved ?? 'null');
    if (Array.isArray(stack) && stack.length > 0 && stack.every(isScreen)) return stack;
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
    case 'players':
    case 'settings':
    case 'stats':
      return true;
    case 'scriptBuilder':
      return (
        (v.from === undefined || typeof v.from === 'string') &&
        (v.importing === undefined || typeof v.importing === 'boolean')
      );
    case 'script':
    case 'bags':
      return typeof v.scriptId === 'string';
    case 'guide':
      return [v.open, v.scriptId].every((id) => id === undefined || typeof id === 'string');
    case 'characterGuide':
      return (
        typeof v.characterId === 'string' &&
        findCharacter(v.characterId) !== undefined &&
        (v.scriptId === undefined || typeof v.scriptId === 'string')
      );
    case 'game':
    case 'recap':
    case 'recapSteps':
    case 'handout':
      return typeof v.gameId === 'string';
    case 'move':
      return typeof v.gameId === 'string' && typeof v.hostId === 'string';
    case 'setup':
      return (
        typeof v.gameId === 'string' &&
        ['bag', 'grimoire', 'prep', 'review'].includes(v.step as string)
      );
    default:
      return false;
  }
}
