import { create } from 'zustand';
import { DEFAULT_TIMER_SETTINGS, type TimerSettings } from './timing';

/** Per-device preferences. Kept in localStorage: losing them only means falling back to defaults. */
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
}

interface Saved {
  timer?: Partial<TimerSettings>;
  storytellerName?: string;
  revealStyle?: RevealStyle;
  handoutPass?: HandoutPass;
}

const KEY = 'botc.settings';

function load(): Pick<SettingsStore, 'timer' | 'storytellerName' | 'revealStyle' | 'handoutPass'> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    // Merge over the defaults so settings added later get sensible values.
    return {
      timer: { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) },
      storytellerName: saved?.storytellerName ?? 'Nick',
      revealStyle: saved?.revealStyle === 'instant' ? 'instant' : 'spin',
      handoutPass: saved?.handoutPass === 'clockwise' ? 'clockwise' : 'storyteller',
    };
  } catch {
    return {
      timer: DEFAULT_TIMER_SETTINGS,
      storytellerName: 'Nick',
      revealStyle: 'spin',
      handoutPass: 'storyteller',
    };
  }
}

function persist(): void {
  const { timer, storytellerName, revealStyle, handoutPass } = useSettings.getState();
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ timer, storytellerName, revealStyle, handoutPass } satisfies Saved),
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
  setHandoutPass: (handoutPass) => {
    useSettings.setState({ handoutPass });
    persist();
  },
}));
