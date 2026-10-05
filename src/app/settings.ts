import { create } from 'zustand';
import { DEFAULT_TIMER_SETTINGS, type TimerSettings } from './timing';

/** Per-device preferences. Kept in localStorage: losing them only means falling back to defaults. */
interface SettingsStore {
  timer: TimerSettings;
  /** Who's storytelling: shown where the Storyteller sits in the circle. */
  storytellerName: string;
  setTimer: (timer: TimerSettings) => void;
  setStorytellerName: (name: string) => void;
}

interface Saved {
  timer?: Partial<TimerSettings>;
  storytellerName?: string;
}

const KEY = 'botc.settings';

function load(): { timer: TimerSettings; storytellerName: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    // Merge over the defaults so settings added later get sensible values.
    return {
      timer: { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) },
      storytellerName: saved?.storytellerName ?? 'Nick',
    };
  } catch {
    return { timer: DEFAULT_TIMER_SETTINGS, storytellerName: 'Nick' };
  }
}

function persist(): void {
  const { timer, storytellerName } = useSettings.getState();
  try {
    localStorage.setItem(KEY, JSON.stringify({ timer, storytellerName } satisfies Saved));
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
}));
