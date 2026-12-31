import { create } from 'zustand';

/**
 * Day countdowns. Times are stored as clock timestamps, not ticks, so a countdown stays right
 * even if the phone throttles the app. These are Storyteller aids, not part of the game log:
 * undo doesn't touch them.
 */

/** Anything that counts down: the day's stages, or one side of a timed nomination. */
export interface Countdown {
  /** Includes time edits, so duration minus time left gives active elapsed time. */
  durationMs?: number;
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
  /** Where the discussion had got to when nominations started, for going back to it. */
  discussion?: {
    left: number;
    paused: boolean;
    warned: boolean;
    alarmed: boolean;
    durationMs?: number;
  };
}

/** A timed nomination: the accuser speaks, then the nominee defends. */
export interface SpeechTimer extends Countdown {
  stage: 'accusation' | 'defence';
  /** The day it's for (its game and dawn): ending the day leaves it behind. */
  day: string;
}

/** Which day a timed nomination belongs to. */
export const speechDay = (gameId: string, dawnSeq: number) => `${gameId}:${dawnSeq}`;

/** Milliseconds left (negative once it's over time). */
export function remaining(timer: Countdown, now: number): number {
  if (timer.pausedRemaining !== null) return timer.pausedRemaining;
  return timer.endsAt === null ? 0 : timer.endsAt - now;
}

/** A fresh, running countdown. */
export function countdown(durationMs: number, now: number): Countdown {
  return {
    durationMs,
    endsAt: now + durationMs,
    pausedRemaining: null,
    warned: false,
    alarmed: false,
  };
}

/** Null for a normal discussion, zero once everyone can talk. */
export function openingRemaining(timer: DayTimer, openingMs: number, now: number): number | null {
  if (timer.stage !== 'discussion' || !openingMs || timer.durationMs === undefined) return null;
  const elapsed = Math.max(0, timer.durationMs - remaining(timer, now));
  return Math.max(0, openingMs - elapsed);
}

export function startStage(
  base: Pick<DayTimer, 'gameId' | 'dawnSeq' | 'discussion'>,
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
    ...(base.discussion && { discussion: base.discussion }),
  };
}

/**
 * On to nominations: their countdown starts, or the timer finishes if they don't have one (null).
 * Remembers where the discussion had got to, in case that was too early.
 */
export function toNominations(timer: DayTimer, durationMs: number | null, now: number): DayTimer {
  return startStage(
    {
      ...timer,
      discussion: {
        durationMs: timer.durationMs,
        left: remaining(timer, now),
        paused: timer.pausedRemaining !== null,
        warned: timer.warned,
        alarmed: timer.alarmed,
      },
    },
    durationMs === null ? 'over' : 'nominations',
    durationMs ?? 0,
    now,
  );
}

/** Back to the discussion, where it had got to (or from the top if that isn't known). */
export function backToDiscussion(timer: DayTimer, fullMs: number, now: number): DayTimer {
  const { gameId, dawnSeq, discussion } = timer;
  if (!discussion) return startStage({ gameId, dawnSeq }, 'discussion', fullMs, now);
  return {
    gameId,
    dawnSeq,
    stage: 'discussion',
    durationMs: discussion.durationMs ?? fullMs,
    endsAt: discussion.paused ? null : now + discussion.left,
    pausedRemaining: discussion.paused ? discussion.left : null,
    warned: discussion.warned,
    alarmed: discussion.alarmed,
  };
}

/** Adds time; if the alarm already went off, it can go off again at the new end. */
export function extend<T extends Countdown>(timer: T, ms: number, now: number): T {
  // Taking time off never goes below zero.
  const before = remaining(timer, now);
  // A tap can land just as the display crosses zero. Don't reset overtime or re-arm its alarm.
  if (before <= 0 && ms <= 0) return timer;
  const left = Math.max(0, Math.max(0, before) + ms);
  return {
    ...timer,
    ...(timer.durationMs !== undefined && { durationMs: timer.durationMs + left - before }),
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
