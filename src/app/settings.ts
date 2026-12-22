import { houseRuleSchema } from '../engine/model/events';
import { create } from 'zustand';
import { currentHostId, settingsKey } from './hostSession';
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
  houseRules: string[];
  rememberHouseRule: (rule: string) => void;
  timer: TimerSettings;
  revealStyle: RevealStyle;
  handoutPass: HandoutPass;
  /**
   * Who's storytelling the next game: someone on the players list, or null when nobody has
   * signed up yet. Undefined for a host that hasn't chosen since this was shared.
   */
  storyteller: string | null | undefined;
  /** Storytellers who've said their phone stays awake in games, so aren't tipped off again. */
  keepAwakeDone: string[];
  setTimer: (timer: TimerSettings) => void;
  setRevealStyle: (style: RevealStyle) => void;
  setHandoutPass: (pass: HandoutPass) => void;
  setStoryteller: (id: string | null) => void;
  markKeepAwakeDone: (storytellerId: string) => void;
  /** New settings from another device. */
  applyRemote: (saved: unknown) => void;
}

interface Saved {
  houseRules?: string[];
  timer?: Partial<TimerSettings>;
  revealStyle?: RevealStyle;
  handoutPass?: HandoutPass;
  storyteller?: string | null;
  keepAwakeDone?: string[];
}

const KEY = settingsKey(currentHostId());

type Values = Pick<
  SettingsStore,
  'timer' | 'revealStyle' | 'handoutPass' | 'storyteller' | 'keepAwakeDone' | 'houseRules'
>;

function fromSaved(saved: Saved | null): Values {
  // Merge over the defaults so settings added later get sensible values.
  return {
    houseRules: Array.isArray(saved?.houseRules)
      ? [
          ...new Set(
            saved.houseRules.flatMap((value) => {
              const result = houseRuleSchema.safeParse(value);
              return result.success ? [result.data] : [];
            }),
          ),
        ]
      : [],
    timer: { ...DEFAULT_TIMER_SETTINGS, ...(saved?.timer ?? {}) },
    revealStyle: saved?.revealStyle === 'instant' ? 'instant' : 'spin',
    handoutPass: saved?.handoutPass === 'clockwise' ? 'clockwise' : 'storyteller',
    // Saved settings can come from another device: only an id, or null for nobody yet.
    storyteller:
      typeof saved?.storyteller === 'string' || saved?.storyteller === null
        ? saved.storyteller
        : undefined,
    keepAwakeDone: Array.isArray(saved?.keepAwakeDone)
      ? saved.keepAwakeDone.filter((id): id is string => typeof id === 'string')
      : [],
  };
}

function load(): Values {
  try {
    return fromSaved(JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null);
  } catch {
    return fromSaved(null);
  }
}

function saveLocally(saved: Saved, key = KEY): void {
  try {
    localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // Storage unavailable: the change lasts until the app closes.
  }
}

/**
 * New settings for a host that isn't the one open, from another device: kept where they're read
 * from when it's next opened.
 */
export function keepSettingsFor(hostId: string, saved: unknown): void {
  saveLocally(fromSaved(saved as Saved), settingsKey(hostId));
}

function persist(): void {
  const { timer, revealStyle, handoutPass, storyteller, keepAwakeDone, houseRules } =
    useSettings.getState();
  const saved: Saved = {
    houseRules,
    timer,
    revealStyle,
    handoutPass,
    ...(storyteller !== undefined && { storyteller }),
    keepAwakeDone,
  };
  saveLocally(saved);
  store.saveSettings(saved).catch(() => {
    // Saved on this device anyway; it just won't be backed up until the next change.
  });
}

export const useSettings = create<SettingsStore>(() => ({
  ...load(),
  rememberHouseRule: (value) => {
    const parsed = houseRuleSchema.safeParse(value);
    const { houseRules } = useSettings.getState();
    if (!parsed.success || houseRules.includes(parsed.data)) return;
    useSettings.setState({ houseRules: [parsed.data, ...houseRules] });
    persist();
  },
  setTimer: (timer) => {
    useSettings.setState({ timer });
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
  setStoryteller: (storyteller) => {
    useSettings.setState({ storyteller });
    persist();
  },
  markKeepAwakeDone: (storytellerId) => {
    const done = useSettings.getState().keepAwakeDone;
    if (done.includes(storytellerId)) return;
    useSettings.setState({ keepAwakeDone: [...done, storytellerId] });
    persist();
  },
  applyRemote: (saved) => {
    const values = fromSaved(saved as Saved);
    useSettings.setState(values);
    saveLocally(values);
  },
}));
