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
  /** The Barista made them sober & healthy: their info is true, whatever else applies. */
  trueInfo: boolean;
  /** The Vortox: they're a Townsfolk (or think so), so any info they get must be false. */
  falseInfo: boolean;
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
 * other answers the rules allow because of Spy/Recluse registration. When the truth isn't
 * required (drunk, poisoned) or isn't allowed (the Vortox), `truth` is null: the actual answer
 * is given as `reference`, and `suggestions` lists a few plausible answers to pick from. Nothing
 * is ever picked for the Storyteller.
 */
export interface Answer<T> {
  truth: T | null;
  options: AnswerOption<T>[];
  /** What's actually true, for reference only, when the truth isn't the answer. */
  reference?: T | null;
  /** Answers the rules forbid (the Vortox: the true one). */
  avoid?: T[];
  /** Plausible answers to pick from when the truth isn't required. Never pre-selected. */
  suggestions?: AnswerOption<T>[];
  /** Why the truth isn't the answer, e.g. "The Vortox is in play: their info must be false." */
  note?: string;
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
  /** Dreamer: a good and an evil token to show, one of them `truth` (when there is one). */
  pair?: Answer<CharacterId>;
}

/** Info shown to a player with nothing to decide (the Evil Twin's twin). */
export interface ShowCard {
  /** Shown above the people, e.g. "Your twin". */
  title: string;
  people: Array<{ playerId: PlayerId; characterId?: CharacterId }>;
}

/**
 * What a character does when they wake. The kinds map to the different step screens:
 * - choose: the player picks players on the phone, then the Storyteller sees the outcome.
 * - number: the Storyteller confirms a number, then the player is shown it (Chef, Empath).
 * - oneOfTwo: "1 of these 2 players is the X" (Washerwoman, Librarian, Investigator).
 * - character: the Storyteller shows a character token about a player (Undertaker).
 * - yesno: the Storyteller confirms a yes or no, then the player is shown it (Flowergirl).
 * - players: the Storyteller points out players (Sage).
 * - decide: the Storyteller makes the choices (Barista).
 * - show: the player is shown something fixed (Evil Twin).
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
      /** How many players they choose (0: only a character, like the Philosopher). */
      count: number;
      allowSelf: boolean;
      /** Who they may choose (default: anyone). The rest are greyed out on their circle. */
      canChoose?(ctx: NightContext, playerId: PlayerId): boolean;
      /** Why some players are greyed out, shown to the player, e.g. "Only living players." */
      chooseHint?: string;
      /** They may choose not to use their ability tonight (Seamstress, Philosopher). */
      optional?: boolean;
      /** They also choose a character (Cerenovus, Pit-Hag), or only one (Philosopher). */
      character?: { prompt: string; choices(ctx: NightContext): CharacterId[] };
      /** They learn something from their choice (the Vortox makes it false). */
      givesInfo?: boolean;
      /** What a yes or no answer means to the player. Default: the Fortune Teller's. */
      yesNoMeaning?: [yes: string, no: string];
      /**
       * Storyteller's-choice questions (★) raised by the choice, e.g. who dies instead of the
       * Mayor. Called again as answers come in, so later questions can depend on earlier ones.
       */
      decisions?(
        ctx: NightContext,
        choices: PlayerId[],
        answers: Answers,
        characterId?: CharacterId | null,
      ): Decision[];
      resolve(
        ctx: NightContext,
        choices: PlayerId[],
        answers: Answers,
        characterId?: CharacterId | null,
      ): ChoiceOutcome;
    }
  | {
      kind: 'number';
      /** Shown to the player above the number, e.g. "Pairs of evil players". */
      prompt: string;
      /** The largest number that could be given (the Storyteller picks from `min` to this). */
      max(ctx: NightContext): number;
      /** The smallest number that makes sense (default 0; the Clockmaker's is 1). */
      min?: number;
      answer(ctx: NightContext): Answer<number>;
    }
  | {
      kind: 'yesno';
      /** Shown to the player, e.g. "Did a Demon vote today?" */
      prompt: string;
      meaning: [yes: string, no: string];
      answer(ctx: NightContext): Answer<boolean>;
    }
  | {
      kind: 'players';
      /** Shown to the player above the names, e.g. "One of these players is the Demon". */
      prompt: string;
      /** How many players the Storyteller points out. */
      count: number;
      /** For a sober player, one of those shown must be `truth`. */
      answer(ctx: NightContext): Answer<PlayerId>;
    }
  | {
      /** The Storyteller decides everything (the Barista), then tells whoever it affects. */
      kind: 'decide';
      decisions(ctx: NightContext, answers: Answers): Decision[];
      resolve(ctx: NightContext, answers: Answers): ChoiceOutcome;
    }
  | { kind: 'show'; card(ctx: NightContext): ShowCard }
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
