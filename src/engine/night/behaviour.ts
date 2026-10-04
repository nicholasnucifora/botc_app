import type { OneOfTwoRules } from '../characters/tb/oneOfTwo';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';

/** Everything a character's night behaviour can look at. */
export interface NightContext {
  state: GameState;
  night: number;
  /** The player waking. */
  actor: PlayerState;
  /** Their ability works (sober and healthy). If false, any info is the Storyteller's call. */
  sober: boolean;
  /** "Mia (seat 4)" */
  label(playerId: PlayerId): string;
  /** Fresh id for reminders the step adds. */
  newId(): string;
}

/** A line in the Storyteller's brief, shown before waking the player. */
export interface Notice {
  tone: 'warning' | 'info' | 'ok';
  text: string;
}

/** An answer the rules allow, and why (e.g. "if Ben (Recluse) registers as evil"). */
export interface AnswerOption<T> {
  value: T;
  reason: string;
}

/**
 * What to tell a player. `truth` is the true answer for a sober, healthy player; `options` are
 * other answers the rules allow because of Spy/Recluse registration. When the player is drunk
 * or poisoned, `truth` is null and there are no options: the Storyteller decides, and the app
 * never makes anything up.
 */
export interface Answer<T> {
  truth: T | null;
  options: AnswerOption<T>[];
}

/** The result of a player's choice, for the Storyteller to confirm. */
export interface ChoiceOutcome {
  /** What it means, e.g. "Mia is poisoned until dusk tomorrow." */
  summary: string;
  /** Effects to record when the Storyteller confirms (e.g. a Poisoned reminder). */
  events: GameEvent[];
  /** Fortune Teller: the yes/no answer to give. */
  yesNo?: Answer<boolean>;
}

/**
 * What a character does when they wake. The kinds map to the different step screens:
 * - choose: the player picks players on the phone, then the Storyteller sees the outcome.
 * - number: the Storyteller confirms a number, then the player is shown it (Chef, Empath).
 * - oneOfTwo: "1 of these 2 players is the X" (Washerwoman, Librarian, Investigator).
 * - grimoire: the player looks at the grimoire (Spy).
 */
export type NightBehaviour = {
  /** Extra context for the Storyteller's brief. */
  notices?(ctx: NightContext): Notice[];
} & (
  | {
      kind: 'choose';
      /** Shown to the player, e.g. "Choose a player to poison." */
      prompt: string;
      count: number;
      allowSelf: boolean;
      resolve(ctx: NightContext, choices: PlayerId[]): ChoiceOutcome;
    }
  | {
      kind: 'number';
      /** Shown to the player above the number, e.g. "Pairs of evil players". */
      prompt: string;
      /** The largest number that could be given (the Storyteller picks from 0 to this). */
      max(ctx: NightContext): number;
      answer(ctx: NightContext): Answer<number>;
    }
  | { kind: 'oneOfTwo'; rules: OneOfTwoRules }
  | { kind: 'grimoire' }
);
