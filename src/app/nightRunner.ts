import { gameEventSchema, type RevolutionaryRegistration } from '../engine/model/events';
import { create } from 'zustand';
import type { PlayerId } from '../engine/model/types';

/**
 * Where the Storyteller is within the current night step. Which step it is comes from the game
 * log; this only tracks progress inside it, and is saved so a reload resumes in place.
 *
 * - brief: the Storyteller's reminders, before waking anyone.
 * - player: the phone is with the player (locked: no Storyteller controls).
 * - handback: the player has finished; locked until the Storyteller holds to unlock.
 * - result: back with the Storyteller, to see the outcome and move on.
 */
/**
 * Where the step is: the Storyteller's brief, the phone with the waking player, back to hand it
 * to the Storyteller, the result, or the phone with a player answering a question themself (the
 * Harlot's chosen player).
 */
export type RunnerStage = 'brief' | 'player' | 'handback' | 'result' | 'asked';

/** What the player screen is showing: their prompt, or a result being shown afterwards. */
export type PlayerView = 'prompt' | 'answer';

export interface RunnerState {
  gameId: string;
  night: number;
  stepId: string;
  stage: RunnerStage;
  view: PlayerView;
  /** Picks in tap order. During the player prompt these may still be incomplete. */
  choices: PlayerId[];
  /** Private subject of a clue, never part of a player's choices. */
  subjectId?: PlayerId;
  /**
   * The answer the Storyteller picked: a number (Chef, Empath), yes/no (Fortune Teller), a
   * character id (Ravenkeeper, Undertaker), or several ids (the Dreamer's 2 tokens, the Sage's
   * 2 players).
   */
  answer: number | boolean | string | string[] | null;
  /** Pending until the Storyteller records the answer. */
  fibbin?: boolean;
  speaker?: 'first' | 'second' | null;
  otherSpeaker?: 'first' | 'second' | null;
  revolutionary?: RevolutionaryRegistration | null;
  /** A character the player chose (Philosopher, Cerenovus, Pit-Hag). */
  picked: string | null;
  /** The player chose not to use their ability tonight (Seamstress, Philosopher…). */
  declined: boolean;
  /** The Storyteller's answers to questions raised by the step (e.g. who dies instead of the Mayor). */
  decisions: Record<string, string>;
  /**
   * Players the chooser has been told about tonight: they chose someone who had died (or come
   * back to life) earlier tonight, so had to choose again. Their phone shows them as they are.
   */
  toldAbout: PlayerId[];
  /** The question a player is answering on the phone (stage "asked"). */
  asking: string | null;
}

const STORAGE_KEY = 'botc.nightRunner';

interface RunnerStore {
  runner: RunnerState | null;
  update: (runner: RunnerState) => void;
}

export const useRunnerStore = create<RunnerStore>(() => ({
  runner: load(),
  update: (runner) => {
    useRunnerStore.setState({ runner });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(runner));
    } catch {
      // Storage unavailable: progress within a step just won't survive a reload.
    }
  },
}));

/** Progress for this exact step, starting fresh at the brief if it's a different step. */
export function runnerFor(
  runner: RunnerState | null,
  gameId: string,
  night: number,
  stepId: string,
): RunnerState {
  if (runner && runner.gameId === gameId && runner.night === night && runner.stepId === stepId) {
    // Saved by an older version of the app, before steps could ask questions or pick characters.
    return {
      ...runner,
      decisions: runner.decisions ?? {},
      picked: runner.picked ?? null,
      declined: runner.declined ?? false,
      toldAbout: runner.toldAbout ?? [],
      asking: runner.asking ?? null,
    };
  }
  return {
    gameId,
    night,
    stepId,
    stage: 'brief',
    view: 'prompt',
    choices: [],
    answer: null,
    decisions: {},
    picked: null,
    declined: false,
    toldAbout: [],
    asking: null,
  };
}

function load(): RunnerState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as RunnerState | null;
    if (!saved || typeof saved.stepId !== 'string') return null;
    if (saved.speaker !== 'first' && saved.speaker !== 'second') saved.speaker = null;
    if (saved.otherSpeaker !== 'first' && saved.otherSpeaker !== 'second')
      saved.otherSpeaker = null;
    if (typeof saved.subjectId !== 'string') delete saved.subjectId;
    const registration = gameEventSchema.safeParse(saved.revolutionary);
    saved.revolutionary =
      registration.success && registration.data.type === 'RevolutionaryRegistered'
        ? registration.data
        : null;
    // Both player and handback are locked. Reloading must never turn a partial
    // pick into a completed choice or bypass the player's order confirmation.
    return saved;
  } catch {
    return null;
  }
}
