import type { OneOfTwoRules } from '../characters/tb/oneOfTwo';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import type { Answers, Decision } from '../resolution/decisions';

/** What a character's `wakes` hook can look at when tonight's plan is built. */
export interface WakeContext {
  state: GameState;
  night: number;
  /** The player who might wake (as the character they believe they are). */
  player: PlayerState;
}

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

/** Why a player is pointed out on the grimoire in the Storyteller's brief (each has a colour). */
export type HighlightTone = 'demon' | 'evil' | 'redherring' | 'neighbour' | 'protected' | 'info';

/** A player to point out on the grimoire before a step, e.g. the Empath's alive neighbours. */
export interface Highlight {
  playerId: PlayerId;
  tone: HighlightTone;
  /** Shown in the legend, e.g. "Alive neighbour", "Red herring". */
  label: string;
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
  /** Ravenkeeper: the character token to show. */
  character?: Answer<CharacterId>;
}

/**
 * What a character does when they wake. The kinds map to the different step screens:
 * - choose: the player picks players on the phone, then the Storyteller sees the outcome.
 * - number: the Storyteller confirms a number, then the player is shown it (Chef, Empath).
 * - oneOfTwo: "1 of these 2 players is the X" (Washerwoman, Librarian, Investigator).
 * - character: the Storyteller shows a character token about a player (Undertaker).
 * - grimoire: the player looks at the grimoire (Spy).
 */
export type NightBehaviour = {
  /** Extra context for the Storyteller's brief. */
  notices?(ctx: NightContext): Notice[];
  /** Players to point out on the grimoire in the brief. */
  highlights?(ctx: NightContext): Highlight[];
} & (
  | {
      kind: 'choose';
      /** Shown to the player, e.g. "Choose a player to poison." */
      prompt: string;
      count: number;
      allowSelf: boolean;
      /**
       * Storyteller's-choice questions (★) raised by the choice, e.g. who dies instead of the
       * Mayor. Called again as answers come in, so later questions can depend on earlier ones.
       */
      decisions?(ctx: NightContext, choices: PlayerId[], answers: Answers): Decision[];
      resolve(ctx: NightContext, choices: PlayerId[], answers: Answers): ChoiceOutcome;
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
  | {
      kind: 'character';
      /** Shown to the player above the token, e.g. "Executed today". */
      prompt: string;
      /** Who the token is about (null: nobody, so there's nothing to show). */
      subject(ctx: NightContext): PlayerId | null;
      answer(ctx: NightContext): Answer<CharacterId>;
    }
  | { kind: 'grimoire' }
);
