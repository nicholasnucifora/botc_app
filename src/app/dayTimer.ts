import { create } from 'zustand';

/**
 * Day countdowns. Times are stored as clock timestamps, not ticks, so a countdown stays right
 * even if the phone throttles the app. These are Storyteller aids, not part of the game log:
 * undo doesn't touch them.
 */

/** Anything that counts down: the day's stages, or one side of a timed nomination. */
export interface Countdown {
  /** When it ends (while running). */
  endsAt: number | null;
  /** Time left (while paused). */
  pausedRemaining: number | null;
  warned: boolean;
  alarmed: boolean;
}

export type TimerStage = 'discussion' | 'nominations' | 'over';

/** The day's countdown: discussion, then (optionally) nominations. Saved across reloads. */
export interface DayTimer extends Countdown {
  gameId: string;
  /** Sequence number of the dawn that started this day; a different dawn means a fresh day. */
  dawnSeq: number;
  stage: TimerStage;
}

/** A timed nomination: the accuser speaks, then the nominee defends. */
export interface SpeechTimer extends Countdown {
  stage: 'accusation' | 'defence';
}

/** Milliseconds left (negative once it's over time). */
export function remaining(timer: Countdown, now: number): number {
  if (timer.pausedRemaining !== null) return timer.pausedRemaining;
  return timer.endsAt === null ? 0 : timer.endsAt - now;
}

/** A fresh, running countdown. */
export function countdown(durationMs: number, now: number): Countdown {
  return { endsAt: now + durationMs, pausedRemaining: null, warned: false, alarmed: false };
}

export function startStage(
  base: Pick<DayTimer, 'gameId' | 'dawnSeq'>,
  stage: TimerStage,
  durationMs: number,
  now: number,
): DayTimer {
  return {
    gameId: base.gameId,
    dawnSeq: base.dawnSeq,
    stage,
    ...countdown(durationMs, now),
    ...(stage === 'over' && { endsAt: null }),
  };
}

/** Adds time; if the alarm already went off, it can go off again at the new end. */
export function extend<T extends Countdown>(timer: T, ms: number, now: number): T {
  // Taking time off never goes below zero.
  const left = Math.max(0, Math.max(0, remaining(timer, now)) + ms);
  return {
    ...timer,
    endsAt: timer.pausedRemaining === null ? now + left : null,
    pausedRemaining: timer.pausedRemaining === null ? null : left,
    warned: left <= 60_000 ? timer.warned : false,
    alarmed: false,
  };
}

export function pause<T extends Countdown>(timer: T, now: number): T {
  if (timer.pausedRemaining !== null) return timer;
  return { ...timer, pausedRemaining: remaining(timer, now), endsAt: null };
}

export function resume<T extends Countdown>(timer: T, now: number): T {
  if (timer.pausedRemaining === null) return timer;
  return { ...timer, endsAt: now + timer.pausedRemaining, pausedRemaining: null };
}

const KEY = 'botc.dayTimer';

interface DayTimerStore {
  timer: DayTimer | null;
  /** A timed nomination in progress (not saved: it only lasts a couple of minutes). */
  speech: SpeechTimer | null;
  set: (timer: DayTimer) => void;
  setSpeech: (speech: SpeechTimer | null) => void;
}

export const useDayTimer = create<DayTimerStore>(() => ({
  timer: load(),
  speech: null,
  set: (timer) => {
    useDayTimer.setState({ timer });
    try {
      localStorage.setItem(KEY, JSON.stringify(timer));
    } catch {
      // Storage unavailable: the timer still runs, it just won't survive a reload.
    }
  },
  setSpeech: (speech) => useDayTimer.setState({ speech }),
}));

function load(): DayTimer | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as DayTimer | null;
    return saved && typeof saved.gameId === 'string' ? saved : null;
  } catch {
    return null;
  }
}
