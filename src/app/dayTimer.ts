import { create } from 'zustand';

/**
 * The day's countdown: discussion, then (optionally) nominations. Times are stored as clock
 * timestamps, not ticks, so the countdown stays right even if the phone throttles the app. Saved
 * to localStorage so a reload keeps going. This is a Storyteller aid, not part of the game log:
 * undo doesn't touch it.
 */
export type TimerStage = 'discussion' | 'nominations' | 'over';

export interface DayTimer {
  gameId: string;
  /** Sequence number of the dawn that started this day; a different dawn means a fresh day. */
  dawnSeq: number;
  stage: TimerStage;
  /** When the current stage ends (while running). */
  endsAt: number | null;
  /** Time left (while paused). */
  pausedRemaining: number | null;
  warned: boolean;
  alarmed: boolean;
}

/** Milliseconds left in the current stage (negative once it's over time). */
export function remaining(timer: DayTimer, now: number): number {
  if (timer.pausedRemaining !== null) return timer.pausedRemaining;
  return timer.endsAt === null ? 0 : timer.endsAt - now;
}

export function startStage(
  base: Pick<DayTimer, 'gameId' | 'dawnSeq'>,
  stage: TimerStage,
  durationMs: number,
  now: number,
): DayTimer {
  return {
    ...base,
    stage,
    endsAt: stage === 'over' ? null : now + durationMs,
    pausedRemaining: null,
    warned: false,
    alarmed: false,
  };
}

/** Adds time; if the alarm already went off, it can go off again at the new end. */
export function extend(timer: DayTimer, ms: number, now: number): DayTimer {
  const left = Math.max(0, remaining(timer, now)) + ms;
  return {
    ...timer,
    endsAt: timer.pausedRemaining === null ? now + left : null,
    pausedRemaining: timer.pausedRemaining === null ? null : left,
    warned: left <= 60_000 ? timer.warned : false,
    alarmed: false,
  };
}

export function pause(timer: DayTimer, now: number): DayTimer {
  if (timer.pausedRemaining !== null) return timer;
  return { ...timer, pausedRemaining: remaining(timer, now), endsAt: null };
}

export function resume(timer: DayTimer, now: number): DayTimer {
  if (timer.pausedRemaining === null) return timer;
  return { ...timer, endsAt: now + timer.pausedRemaining, pausedRemaining: null };
}

const KEY = 'botc.dayTimer';

interface DayTimerStore {
  timer: DayTimer | null;
  set: (timer: DayTimer) => void;
}

export const useDayTimer = create<DayTimerStore>(() => ({
  timer: load(),
  set: (timer) => {
    useDayTimer.setState({ timer });
    try {
      localStorage.setItem(KEY, JSON.stringify(timer));
    } catch {
      // Storage unavailable: the timer still runs, it just won't survive a reload.
    }
  },
}));

function load(): DayTimer | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as DayTimer | null;
    return saved && typeof saved.gameId === 'string' ? saved : null;
  } catch {
    return null;
  }
}
