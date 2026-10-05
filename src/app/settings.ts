import { create } from 'zustand';
import { DEFAULT_TIMER_SETTINGS, type TimerSettings } from './timing';

/** Per-device preferences. Kept in localStorage: losing them only means falling back to defaults. */
interface SettingsStore {
  timer: TimerSettings;
  setTimer: (timer: TimerSettings) => void;
}

const KEY = 'botc.settings';

function load(): TimerSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as {
      timer?: Partial<TimerSettings>;
    } | null;
    // Merge over the defaults so settings added later get sensible values.
    return { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) };
  } catch {
    return DEFAULT_TIMER_SETTINGS;
  }
}

export const useSettings = create<SettingsStore>(() => ({
  timer: load(),
  setTimer: (timer) => {
    useSettings.setState({ timer });
    try {
      localStorage.setItem(KEY, JSON.stringify({ timer }));
    } catch {
      // Storage unavailable: the change lasts until the app closes.
    }
  },
}));
