import type { OneOfTwoRules } from '../characters/tb/oneOfTwo';
import type { GameEvent, RevolutionaryRegistration } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import type { Answers, Decision } from '../resolution/decisions';
import type { NotePart } from '../day/note';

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
  /** Private choice of subject when more than one execution caused a death. */
  subjectId?: PlayerId;
  /** Their ability works (sober and healthy). If false, any info is the Storyteller's call. */
  sober: boolean;
  /** The Barista made them sober & healthy: their info is true, whatever else applies. */
  trueInfo: boolean;
  /** The Vortox: they're a Townsfolk (or think so), so any info they get must be false. */
  falseInfo: boolean;
  /** Private draft for this answer only. It never disables the player's ability. */
  fibbin?: boolean;
  /** The chosen Storyteller must give a false clue, without spending the Fibbin. */
  knavesLie?: boolean;
  revolutionary?: RevolutionaryRegistration;
  /**
   * The Goon was chosen at this position among several attacks (the Shabaloth's, the Po's):
   * attacks from there on fail. Undefined when it doesn't apply.
   */
  goonAt?: number;
  /** "Mia (seat 4)" (in the brief's notes: their photo and name) */
  label(playerId: PlayerId): string;
  /** Where their character matters too: "Mia (seat 4, the Recluse)" (in notes: its icon). */
  labelWithRole(playerId: PlayerId): string;
  /** Fresh id for reminders the step adds. */
  newId(): string;
}

/** A line in the Storyteller's brief, shown before waking the player. */
export interface Notice {
  tone: 'warning' | 'info' | 'ok';
  /** In words: names, not seats (see `parts` for how it's drawn). */
  text: string;
  /** Players and characters drawn in (photos, the odd icon). Filled in by `stepNotices`. */
  parts?: NotePart[];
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
  /** Chambermaid: a number to show, from 0 to `max`. */
  number?: Answer<number> & { max: number };
}

/** Info shown to a player with nothing to decide (the Evil Twin's twin, the Godfather). */
export interface ShowCard {
  /** Shown above the people, e.g. "Your twin". */
  title: string;
  people: Array<{ playerId: PlayerId; characterId?: CharacterId }>;
  /** Character tokens on their own (the Outsiders in play, for the Godfather). */
  characters?: CharacterId[];
  /** Private token choices for this answer. Only the final card is handed over. */
  selection?: {
    ready: boolean;
    truth: CharacterId[];
    choices: { id: CharacterId; disabled: boolean }[];
    hint: string;
    allowNone: boolean;
  };
  /** Shown when there's nothing else, e.g. "There are no Outsiders in play." */
  message?: string;
}

/** A character whose ability can be given (the Apprentice's), as a token to pick. */
export interface GainChoice {
  characterId: CharacterId;
  /** A word on the token where it matters, e.g. "In play", "Does nothing". */
  note?: string;
  /** Can't be given here: greyed out (the notices say why). */
  disabled?: boolean;
}

/** What happens at a Demon's step when it doesn't wake (the Exorcist chose it). */
export interface AsleepBehaviour {
  decisions?(ctx: NightContext, answers: Answers): Decision[];
  resolve(ctx: NightContext, answers: Answers): ChoiceOutcome;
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
 * - gain: the Storyteller picks a character whose ability they gain, then shows it (Apprentice).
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
      prompt: string | ((ctx: NightContext) => string);
      /**
       * How many players they choose (0: only a character, like the Philosopher). Can depend
       * on the night (the Po: 3 after choosing no-one).
       */
      count: number | ((ctx: NightContext) => number);
      allowSelf: boolean;
      /** Who they may choose (default: anyone). The rest are greyed out on their circle. */
      canChoose?(ctx: NightContext, playerId: PlayerId): boolean;
      /** For a hidden restriction, check only after handback and show this note in private. */
      checkPrivately?: string;
      /** Mixed Traveller / ordinary choices require a re-pick unless the host opts in. */
      crossesTravellerBoundary?(ctx: NightContext, choices: readonly PlayerId[]): boolean;
      /** Why some players are greyed out, shown to the player, e.g. "Only living players." */
      chooseHint?: string;
      /** They may choose not to use their ability tonight (Seamstress, Philosopher, the Po). */
      optional?: boolean | ((ctx: NightContext) => boolean);
      /** What still happens when they don't wake (the Exorcist chose the Demon). */
      asleep?: AsleepBehaviour;
      /** Several attacks one after another: choosing the Goon only stops those from it on. */
      sequential?: boolean;
      /** They also choose a character (Cerenovus, Pit-Hag), or only one (Philosopher). */
      character?: {
        prompt: string | ((ctx: NightContext) => string);
        choices(ctx: NightContext): CharacterId[];
      };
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
      /** Include the truth or a valid alternative registration for a sober player. */
      answer(ctx: NightContext): Answer<PlayerId>;
      /** Who may be pointed out (default: anyone). The rest are greyed out. */
      canPick?(ctx: NightContext, playerId: PlayerId): boolean;
      /** Show each player's character token too (the Grandmother's grandchild). */
      showCharacters?: boolean;
    }
  | {
      /**
       * The Storyteller makes up Demon info (the Lunatic): "these are your Minions" (any
       * players) and 3 good characters as bluffs.
       */
      kind: 'fakeDemonInfo';
      /** How many "Minions" to point out. */
      minions(ctx: NightContext): number;
    }
  | {
      /** The Storyteller decides everything (the Barista), then tells whoever it affects. */
      kind: 'decide';
      /** Each answer determines the next question. Show one at a time. */
      sequential?: boolean;
      decisions(ctx: NightContext, answers: Answers): Decision[];
      resolve(ctx: NightContext, answers: Answers): ChoiceOutcome;
    }
  | {
      /**
       * The Storyteller picks a character (★) whose ability the player gains, from tokens; the
       * player is then shown it, before using it (the Apprentice).
       */
      kind: 'gain';
      choices(ctx: NightContext): GainChoice[];
      /** Questions that come with the one picked (★), e.g. the Fortune Teller's red herring. */
      questions(ctx: NightContext, characterId: CharacterId, answers: Answers): Decision[];
      /** What giving them it does. */
      outcome(ctx: NightContext, characterId: CharacterId, answers: Answers): ChoiceOutcome;
    }
  | { kind: 'show'; card(ctx: NightContext, picked?: CharacterId[]): ShowCard }
  | { kind: 'oneOfTwo'; rules: OneOfTwoRules }
  | {
      kind: 'character';
      /** Shown to the player above the token, e.g. "Executed today". */
      prompt: string;
      /** Who the token is about (null: nobody, so there's nothing to show). */
      subjects?(ctx: NightContext): PlayerId[];
      subject(ctx: NightContext): PlayerId | null;
      answer(ctx: NightContext): Answer<CharacterId>;
    }
  | { kind: 'grimoire' }
);

type ChooseBehaviour = Extract<NightBehaviour, { kind: 'choose' }>;

/** How many players they choose tonight. */
export function chooseCount(behaviour: ChooseBehaviour, ctx: NightContext): number {
  return typeof behaviour.count === 'function' ? behaviour.count(ctx) : behaviour.count;
}

/** Whether they may choose not to use their ability tonight. */
export function chooseOptional(behaviour: ChooseBehaviour, ctx: NightContext): boolean {
  return typeof behaviour.optional === 'function'
    ? behaviour.optional(ctx)
    : (behaviour.optional ?? false);
}

/** What the player is asked to do tonight. */
export function choosePrompt(behaviour: ChooseBehaviour, ctx: NightContext): string {
  return typeof behaviour.prompt === 'function' ? behaviour.prompt(ctx) : behaviour.prompt;
}
