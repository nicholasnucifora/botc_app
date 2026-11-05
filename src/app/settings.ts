import { create } from 'zustand';
import { currentHostId, LOCAL_HOST, settingsKey } from './hostSession';
import { store } from './persistence/db';
import { DEFAULT_TIMER_SETTINGS, type TimerSettings } from './timing';

/**
 * Each host's preferences. Kept in localStorage so they're there straight away, and backed up
 * with the host's other things. Losing them only means falling back to defaults.
 */
/** How a handed-out character appears: a spinner landing on it, or straight away. */
export type RevealStyle = 'spin' | 'instant';

/** After each player sees their character: back to the Storyteller, or on to the next player. */
export type HandoutPass = 'storyteller' | 'clockwise';

interface SettingsStore {
  timer: TimerSettings;
  /** Who's storytelling: shown where the Storyteller sits in the circle. */
  storytellerName: string;
  revealStyle: RevealStyle;
  handoutPass: HandoutPass;
  setTimer: (timer: TimerSettings) => void;
  setStorytellerName: (name: string) => void;
  setRevealStyle: (style: RevealStyle) => void;
  setHandoutPass: (pass: HandoutPass) => void;
  /** New settings from another device. */
  applyRemote: (saved: unknown) => void;
}

interface Saved {
  timer?: Partial<TimerSettings>;
  storytellerName?: string;
  revealStyle?: RevealStyle;
  handoutPass?: HandoutPass;
}

const KEY = settingsKey(currentHostId());
/** Before hosts, there was one Storyteller. A new host fills in their own name. */
const DEFAULT_NAME = (currentHostId() ?? LOCAL_HOST) === LOCAL_HOST ? 'Nick' : '';

type Values = Pick<SettingsStore, 'timer' | 'storytellerName' | 'revealStyle' | 'handoutPass'>;

function fromSaved(saved: Saved | null): Values {
  // Merge over the defaults so settings added later get sensible values.
  return {
    timer: { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) },
    storytellerName:
      typeof saved?.storytellerName === 'string' ? saved.storytellerName : DEFAULT_NAME,
    revealStyle: saved?.revealStyle === 'instant' ? 'instant' : 'spin',
    handoutPass: saved?.handoutPass === 'clockwise' ? 'clockwise' : 'storyteller',
  };
}

function load(): Values {
  try {
    return fromSaved(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null);
  } catch {
    return fromSaved(null);
  }
}

function saveLocally(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage unavailable: the change lasts until the app closes.
  }
}

function persist(): void {
  const { timer, storytellerName, revealStyle, handoutPass } = useSettings.getState();
  const saved: Saved = { timer, storytellerName, revealStyle, handoutPass };
  saveLocally(saved);
  store.saveSettings(saved).catch(() => {
    // Saved on this device anyway; it just won't be backed up until the next change.
  });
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
  setHandoutPass: (handoutPass) => {
    useSettings.setState({ handoutPass });
    persist();
  },
  applyRemote: (saved) => {
    const values = fromSaved(saved as Saved);
    useSettings.setState(values);
    saveLocally(values);
  },
}));
