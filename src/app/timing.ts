/**
 * How long day phases last. These are the app's own suggestions (the rules leave it to the
 * Storyteller): more living players means more to talk about, and day 1 gets extra time because
 * nobody has shared anything yet. Everything can be changed in Settings or on the fly.
 */

export type DurationMode = 'auto' | 'fixed';

export interface TimerSettings {
  discussion: { mode: DurationMode; minutes: number };
  nominations: { mode: DurationMode | 'off'; minutes: number };
  /** Each side of a timed nomination (accusation, then defence). */
  speechMinutes: number;
  /** Distinguish an explicit 2 minutes from the old automatically saved default. */
  speechMinutesChosen?: boolean;
  /** Short alert one minute before time runs out. */
  warnOneMinute: boolean;
  sound: boolean;
  vibrate: boolean;
}

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  discussion: { mode: 'auto', minutes: 6 },
  nominations: { mode: 'auto', minutes: 3 },
  speechMinutes: 1,
  warnOneMinute: true,
  sound: true,
  vibrate: true,
};

/** Older hosts saved the two-minute default even if they never opened Settings. */
export function restoreTimerSettings(saved?: Partial<TimerSettings>): TimerSettings {
  const minutes = saved?.speechMinutes;
  const valid =
    typeof minutes === 'number' && Number.isInteger(minutes) && minutes >= 1 && minutes <= 30;
  return {
    ...DEFAULT_TIMER_SETTINGS,
    ...saved,
    speechMinutes:
      valid && (minutes !== 2 || saved?.speechMinutesChosen === true)
        ? minutes
        : DEFAULT_TIMER_SETTINGS.speechMinutes,
  };
}

const MINUTE = 60_000;
const HALF_MINUTE = 30_000;

/** Rounds to the nearest half minute, within [min, max] minutes. */
function tidy(ms: number, minMinutes: number, maxMinutes: number): number {
  const clamped = Math.min(maxMinutes * MINUTE, Math.max(minMinutes * MINUTE, ms));
  return Math.round(clamped / HALF_MINUTE) * HALF_MINUTE;
}

/** Discussion: 2 min + 30 s per living player, +2 min on day 1, between 3 and 12 minutes. */
export function discussionMs(settings: TimerSettings, alive: number, day: number): number {
  if (settings.discussion.mode === 'fixed') return settings.discussion.minutes * MINUTE;
  const firstDay = day === 1 ? 2 * MINUTE : 0;
  return tidy(2 * MINUTE + alive * HALF_MINUTE + firstDay, 3, 12);
}

/** Nominations: 1 min + 20 s per living player, between 2 and 6 minutes. Null when turned off. */
export function nominationsMs(settings: TimerSettings, alive: number): number | null {
  if (settings.nominations.mode === 'off') return null;
  if (settings.nominations.mode === 'fixed') return settings.nominations.minutes * MINUTE;
  return tidy(MINUTE + alive * 20_000, 2, 6);
}

/** "4:05", or "+0:12" once time is up. */
export function formatClock(ms: number): string {
  const over = ms < 0;
  const total = Math.ceil(Math.abs(ms) / 1000);
  const text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  return over ? `+${text}` : text;
}
