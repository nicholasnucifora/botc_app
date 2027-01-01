import type { GameEvent } from '../model/events';
import type { GameResult } from '../model/state';

/**
 * A Storyteller's-choice question (★ in the rules doc): the app lists the legal options and
 * never picks one itself, e.g. "Does the Recluse register as the Demon?".
 */
export interface Decision {
  id: string;
  question: string;
  options: DecisionOption[];
  /**
   * "player": options whose value is a player id are picked on the grimoire (anyone else greyed
   * out); any other options are shown as buttons.
   */
  pick?: 'player' | 'character';
  /**
   * The player answers it themself, on the phone (the Harlot's chosen player). The Storyteller
   * can still answer it for them, if they nodded or shook their head.
   */
  ask?: PlayerQuestion;
  /** A ruling that needs the choice made again, or would give away a hidden role by doing so. */
  reselect?: 'usual' | 'revealsRole';
}

/** A question put to a player on the phone: a character's token, and what it asks. */
export interface PlayerQuestion {
  playerId: string;
  /** The token they're shown, e.g. the Harlot's. */
  characterId: string;
  /** Under the token, e.g. "This character selected you". */
  caption: string;
  question: string;
}

export interface DecisionOption {
  value: string;
  label: string;
}

/** The Storyteller's answers so far, by decision id. */
export type Answers = Readonly<Record<string, string>>;

/** A line explaining what will happen. */
export interface Line {
  tone: 'warning' | 'info' | 'ok';
  text: string;
}

/**
 * What an action would do, for the Storyteller to read and confirm before anything is
 * recorded. Confirming needs every decision answered.
 */
export interface Proposal {
  lines: Line[];
  /** Questions to answer first. Includes ones already answered (so they stay visible). */
  decisions: Decision[];
  /** Recorded on confirm. */
  events: GameEvent[];
  /** The game would end. The Storyteller confirms this separately. */
  win: GameResult | null;
  /** Why it can't be done at all (e.g. a second execution today). */
  blocked?: string;
}

/** True once every decision has an answer. */
export function allAnswered(decisions: readonly Decision[], answers: Answers): boolean {
  return decisions.every((d) => d.options.some((o) => o.value === answers[d.id]));
}

/** Later questions can disappear and then return with the same id but different consequences. */
export function answerInOrder(
  decisions: readonly Decision[],
  answers: Answers,
  id: string,
  value: string | null,
): Record<string, string> {
  if (answers[id] === value) return { ...answers };
  const updated: Record<string, string> = {};
  for (const d of decisions) {
    if (d.id === id) break;
    const prior = answers[d.id];
    if (prior !== undefined) updated[d.id] = prior;
  }
  if (value !== null) updated[id] = value;
  return updated;
}

export const YES_NO: DecisionOption[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];
