import { create } from 'zustand';
import { DEFAULT_TIMER_SETTINGS, type TimerSettings } from './timing';

/** Per-device preferences. Kept in localStorage: losing them only means falling back to defaults. */
/** How a handed-out character appears: a spinner landing on it, or straight away. */
export type RevealStyle = 'spin' | 'instant';

interface SettingsStore {
  timer: TimerSettings;
  /** Who's storytelling: shown where the Storyteller sits in the circle. */
  storytellerName: string;
  revealStyle: RevealStyle;
  setTimer: (timer: TimerSettings) => void;
  setStorytellerName: (name: string) => void;
  setRevealStyle: (style: RevealStyle) => void;
}

interface Saved {
  timer?: Partial<TimerSettings>;
  storytellerName?: string;
  revealStyle?: RevealStyle;
}

const KEY = 'botc.settings';

function load(): { timer: TimerSettings; storytellerName: string; revealStyle: RevealStyle } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    // Merge over the defaults so settings added later get sensible values.
    return {
      timer: { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) },
      storytellerName: saved?.storytellerName ?? 'Nick',
      revealStyle: saved?.revealStyle === 'instant' ? 'instant' : 'spin',
    };
  } catch {
    return { timer: DEFAULT_TIMER_SETTINGS, storytellerName: 'Nick', revealStyle: 'spin' };
  }
}

function persist(): void {
  const { timer, storytellerName, revealStyle } = useSettings.getState();
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ timer, storytellerName, revealStyle } satisfies Saved),
    );
  } catch {
    // Storage unavailable: the change lasts until the app closes.
  }
}

export const useSettings = create<SettingsStore>(() => ({
  ...load(),
  setTimer: (timer) => {
    useSettings.setState({ timer });
    persist();
  },
  setStorytellerName: (storytellerName) => {
    useSettings.setState({ storytellerName });
    persist();
  },
  setRevealStyle: (revealStyle) => {
    useSettings.setState({ revealStyle });
    persist();
  },
}));
