import type {
  RevolutionaryRegistration,
  Bootlegger,
  AngelReminder,
  Consequence,
  StepResult,
  OutsiderChoices,
} from './events';
import type { Alignment, CharacterId, PlayerId } from './types';

/** One current private challenge per player, independent of their character. */
export type ZenomancerGoal = {
  playerId: PlayerId;
  goal: string;
} & (
  | { stage: 'draft' | 'active' }
  | { stage: 'achieved'; clue?: string }
  | { stage: 'rewarded'; clue: string | null }
);

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** The friends-list entry this player came from, if any. */
  rosterId: string | null;
  /** Their true character. Null until assigned. */
  characterId: CharacterId | null;
  /**
   * The character the player believes they are. Equal to `characterId` except for the Drunk,
   * who believes they're a Townsfolk.
   */
  believedCharacterId: CharacterId | null;
  /** Chosen by the Storyteller for Travellers. Everyone else's alignment comes from their team. */
  travellerAlignment: Alignment | null;
  /**
   * Their alignment, when an ability made it differ from their character's team (a Snake
   * Charmer turned evil, a good Witch made by the Pit-Hag). Null: the team's alignment.
   */
  alignmentOverride: Alignment | null;
  /** A Philosopher's (or Apprentice's) gained ability: they act as this character from now on. */
  gainedAbility: CharacterId | null;
  /** Whose ability gave them it: the Philosopher's or the Apprentice's. */
  gainedBy: CharacterId | null;
  /** The night they gained it, their first night with it. Null if it wasn't at night. */
  gainedNight: number | null;
  /** The Storyteller's Demon token for a borrowed Lunatic ability. */
  gainedDemon?: CharacterId;
  /** A second Philosopher pick already replaced a previous choice. */
  replacedAbility?: boolean;
  /** A fresh ability after a swap, character change or resurrection. */
  newRole?:
    { night: number; copy: number | null; source: CharacterId; returnNumber?: number } | undefined;
  popeCopy?: number | undefined;
  alive: boolean;
  /** Alive, but registers (and is shown) as dead: the Zombuul after its first death. */
  registersDead: boolean;
  /** A new Zombuul ability behind an existing public death marker. */
  freshZombuul?: boolean | undefined;
}

export interface StartingInfo {
  /** The character token shown, or null for "0" (Librarian with no Outsiders). */
  shownCharacterId: CharacterId | null;
  playerIds: PlayerId[];
}

/**
 * Where prepared info is kept: under the character it's for, or for an ability someone gained
 * (an Apprentice's), under the character and them, so it's never mixed up with anyone else's.
 */
export function infoKey(characterId: CharacterId, playerId?: PlayerId | null): string {
  return playerId ? `${characterId}@${playerId}` : characterId;
}

/** The characters in play, as chosen before dealing. */
export interface Bag {
  outsiderChoices?: OutsiderChoices;
  characterIds: CharacterId[];
  /** The Townsfolk the Drunk believes they are (the token put in the bag instead). */
  drunkBelieves: CharacterId | null;
  /** The ones the Storyteller picked themselves (a random bag keeps these and fills the rest). */
  pinned: CharacterId[];
}

/** What the Storyteller said about a Traveller when adding it. */
export interface TravellerPlan {
  /** The person it's for, who has it already. Null: someone at random, drawn with the rest. */
  playerId: PlayerId | null;
  /** The side they've put them on, whoever gets it. Null: not decided yet. */
  alignment: Alignment | null;
}

export type Phase =
  { kind: 'setup' } | { kind: 'night'; night: number } | { kind: 'day'; day: number };

/** When a reminder token comes off the grimoire by itself. */
export type ReminderExpiry = 'dusk' | 'dawn' | 'never';

/** A reminder token on a player, like in a physical grimoire ("Poisoned", "Safe", "Master"). */
export interface Reminder {
  id: string;
  /** When it was placed. */
  phase: Phase;
  playerId: PlayerId;
  /** The token's text, from the source character's official reminders. */
  label: string;
  /** The character whose ability placed it. */
  sourceCharacterId: CharacterId;
  /** The player whose ability placed it. Its effect ends if they lose that ability. */
  sourcePlayerId: PlayerId | null;
  expires: ReminderExpiry;
  /** Each Vigormortis poison belongs to one dead Minion. */
  linkedMinionId?: PlayerId;
  /** Also comes off at the dusk that starts this night. */
  untilNight?: number;
}

/** The relevant facts at the time of a choice. Later token swaps cannot rewrite a clue. */
export interface NightParticipant {
  id: PlayerId;
  characterId: CharacterId | null;
  evil: boolean;
}

/** A night step the Storyteller has finished. */
export interface CompletedStep {
  /** A successful choice at handback. A later cure cannot reveal the Exorcist. */
  exorcism?: { exorcistId: PlayerId; demonId: PlayerId };
  /** Who made a pretend attack and who was entitled to learn it at that instant. */
  lunaticTurn?: { playerId: PlayerId; demonIds: PlayerId[] };
  action?: { actor: NightParticipant; targets: NightParticipant[] };
  /** Evidence for the Mathematician at the time of the step, before later changes. */
  interference?: { playerId: PlayerId; cause: 'vortox' | 'soldier' | 'snakecharmer' };
  /** Who woke for their own ability. Null means nobody, omitted in older games. */
  wokePlayerId?: PlayerId | null;
  night: number;
  stepId: string;
  result: StepResult;
}

/** How a player died. Execution and exile have their own events; the rest come from PlayerDied. */
export type DeathCause =
  | 'execution'
  | 'exile'
  | 'demon'
  | 'slayer'
  | 'gunslinger'
  | 'gnome'
  | 'gangster'
  | 'doomsayer'
  | 'hellslibrarian'
  | 'witch'
  | 'assassin'
  /** Had to leave the game early. */
  | 'left'
  | 'other';

export interface LibrarianCase {
  reminderId: string;
  playerId: PlayerId;
  reminder: (Consequence & { due: number }) | null;
}

export interface Death {
  /** A daytime Outsider death counts even after a swap or reincarnation. */
  outsider?: true;
  /** A Demon killed this player while they were waking as the Sage. */
  sage?: true;
  /** They had (or believed they had) the Ravenkeeper ability at death. */
  ravenkeeper?: true;
  /** The poison can be removed before the Sage or Ravenkeeper wakes. */
  pukkaClue?: true;
  /** The character who registered as dying by execution, before later changes. */
  executedAs?: Pick<
    PlayerState,
    'characterId' | 'believedCharacterId' | 'gainedAbility' | 'gainedBy'
  >;
  playerId: PlayerId;
  cause: DeathCause;
  /** When it happened (the night or day). */
  phase: Phase;
  killerId?: PlayerId;
  /** Barber was working at the instant of death. Later swaps and sobriety cannot change this. */
  barber?: true;
  /** Actual identity when they died, before any later changes or resurrection. */
  tor?: { characterId: CharacterId; alignment: Alignment; told?: true };
  /** A real death under Hindu. Keep the original character for death and execution information. */
  hindu?: {
    before: PlayerState;
    number: number;
    travellerId?: CharacterId;
    introduced?: boolean;
  };
  /** The Zombuul's first death: they only seem to die. */
  seeming?: boolean;
  /** A real death that other abilities see as an already dead player. */
  alreadyRegisteredDead?: boolean;
  /** Pending (null), scheduled, or absent. Correcting this death removes its reminder too. */
  angel?: (AngelReminder & { due: number }) | null;
}

/** An execution. A Butcher can allow a second one that day. */
export interface Execution {
  /** The day it counts as that day's execution; null for a night execution (madness). */
  day: number | null;
  playerId: PlayerId;
  /** False if they survived or were already dead. */
  died: boolean;
  /** The execution is already included in the day's apparent deaths. */
  seeming?: boolean;
}

/** A character change mid-game, e.g. the Scarlet Woman becoming the Imp. */
export interface CharacterChange {
  playerId: PlayerId;
  from: CharacterId | null;
  /** Before the change, even if the new character later changed alignment. */
  wasEvil: boolean;
  to: CharacterId;
  /** The character whose ability caused it. */
  cause: CharacterId;
  phase: Phase;
  /** How many night steps were done when it happened: it happened during the next one. */
  afterStep: number;
}

/** Notes the Storyteller keeps during a day, for night abilities. */
export interface DayFlags {
  demonVoted: boolean;
  minionNominated: boolean;
  /** The Gossip made a true statement today. */
  gossipTrue: boolean;
}

export interface JugglerGuesses {
  day: number;
  jugglerId: PlayerId;
  guesses: Array<{ playerId: PlayerId; characterId: CharacterId }>;
  /** How many were right when they were made. */
  correct: number;
  /**
   * They are the Juggler, on their first day as one. False is a fake-out (someone bluffing
   * it, or a Juggler whose first day has passed): nothing comes of it.
   */
  real: boolean;
  /** Guessed while dead as the Juggler. Requires a Bone Collector visit that night. */
  whileDead?: boolean;
}

/** A nomination made today, recorded as it happened. */
export interface Nomination {
  id: string;
  day: number;
  /** A separate vote after the first execution, even if the nominee was nominated earlier. */
  afterExecution: boolean;
  nominatorId: PlayerId;
  nomineeId: PlayerId;
  /** The Bishop seat stood for the Storyteller when the nomination was made. */
  byStoryteller?: true;
  /** Their side when nominated, for the Bishop's daily reminder. */
  nomineeAlignment: Alignment | null;
  nominatorCharacter: CharacterId | null;
  nominatedOutsider: boolean;
  evilVoterIds: PlayerId[];
  outsiderVoterIds: PlayerId[];
  /** Everyone whose hand went up (as many as the Storyteller tapped). */
  voterIds: PlayerId[];
  /** Rebuilt from the log. No hand yet means use the current circle. */
  round?: {
    alive: number;
    travellers: number;
    voudonId: PlayerId | null;
    weighted: boolean;
    voters: {
      id: PlayerId;
      alive: boolean;
      beggar: boolean;
      demon: boolean;
      outsider: boolean;
      evil: boolean;
    }[];
  };
  /** Votes needed to put someone on the block when voting began. */
  votesNeeded: number;
  /** The nominator was a Minion at the time (the Town Crier learns this). */
  byMinion: boolean;
  /** Voters who were a Demon when they voted, dead ones too (the Flowergirl learns this). */
  demonVoterIds: PlayerId[];
  /** Voters who were dead when they voted: that used up their one ghost vote. */
  ghostVoterIds: PlayerId[];
  weights: Record<PlayerId, number>;
}

/** What the Savant was told on a visit. */
export interface SavantVisit {
  day: number;
  savantId: PlayerId;
  /** `truth` is null in games saved before it was recorded. */
  statements: Array<{ text: string; truth: boolean | null }>;
}

export interface GameResult {
  winner: Alignment;
  reason: string;
}

/** Someone on the friends list (if they were), by the name they had then. */
export interface PersonRef {
  rosterId: string | null;
  name: string;
}

/** Derived game state. Never persisted: always rebuilt from the event log. */
export interface GameState {
  id: string;
  scriptId: string;
  customScript?: import('../../data/scripts/custom').CustomScript;
  phase: Phase;
  /**
   * The circle as laid out, clockwise from seat 1 (the first seat clockwise from the
   * Storyteller). Null is an empty seat; there should be none once setup is complete.
   */
  seats: Array<PlayerId | null>;
  /** The seated players in clockwise order (`seats` without empty seats). Rules use this. */
  seating: PlayerId[];
  /**
   * The Storyteller's slot on screen (0 = top, clockwise; seat 1 is the next slot). Null means
   * the default, at the bottom.
   */
  storytellerSlot: number | null;
  players: Record<PlayerId, PlayerState>;
  /** The characters in play, once chosen. Null for games set up before bags existed. */
  bag: Bag | null;
  /**
   * The prepared bag the characters came from, if they did. Changing the characters forgets it,
   * and it's used up when the game starts.
   */
  preparedBagId: string | null;
  /** Who made that prepared bag (older games didn't note it). */
  preparedBagBy: PersonRef | null;
  /** Who ran the game, as noted when it was set up and started. Null in older games. */
  storyteller: PersonRef | null;
  knaves: { second: PersonRef; liar: 'first' | 'second'; switchedAt: number | null } | null;
  /** Characters were handed out on the phone or confirmed in person with the Gardener. Seats and characters are fixed. */
  handedOut: boolean;
  /**
   * A house rule (not in the official rules): players who may put their character back and draw
   * another when they're handed out on the phone, and how many times. Most games have none.
   */
  rerollsAllowed: Record<PlayerId, number>;
  /**
   * Another house rule: players who draw a good (or evil) character when they're handed out on
   * the phone, if there's one left. Most games have none.
   */
  drawSide: Record<PlayerId, Alignment>;
  /**
   * Who each Traveller in the bag is for, until the game starts. One that isn't here hasn't been
   * said yet: it was added before the app asked, or whoever it was for isn't playing any more.
   */
  travellerPlans: Record<CharacterId, TravellerPlan>;
  redHerringId: PlayerId | null;
  /**
   * The red herring chosen as a character (with the bag), before anyone has theirs. Until the
   * game starts, `redHerringId` is whoever has it. Null when a player was chosen instead.
   */
  redHerringRole: CharacterId | null;
  bluffs: CharacterId[];
  /** Fabled and Loric in play (Storyteller characters), in the order added. */
  storytellerCharacters: CharacterId[];
  stormCatcher: CharacterId | null;
  stormRecipients: PlayerId[];
  /** Public additions, independent of which tokens went in the bag. */
  bootlegger: Bootlegger | null;
  /** Follows the people when the seating order changes. One use shared between them. */
  revolutionaries: [PlayerId, PlayerId] | null;
  /** A private deal choice for this pair. Null means nobody has answered yet. */
  revolutionaryDraw: 'random' | Alignment | null;
  /** Private support preference. Older games have no recorded choice. */
  revolutionaryWakeTogether: boolean | null;
  revolutionaryUse: RevolutionaryRegistration | null;
  /** A private pick is checked on handback. Two separate counts start only after reveal. */
  fiddler: {
    demonId: PlayerId;
    playerId: PlayerId | null;
    hands: [number | null, number | null] | null;
  } | null;
  angelProtected: PlayerId[];
  librarianCases: LibrarianCase[];
  zenomancerGoals: ZenomancerGoal[];
  /** Shared by day and night. Hiding the cue leaves the Fabled in play. */
  fiascoReminder: 'pending' | 'announce' | 'hidden';
  /**
   * Prepared first-night info, keyed by the character it's for (e.g. "washerwoman"), or for an
   * ability someone gained (an Apprentice's), by the character and the player (`infoKey`).
   */
  startingInfo: Record<string, StartingInfo>;
  reminders: Reminder[];
  completedSteps: CompletedStep[];
  /** Each actual change counts once for the Chambermaid. Older games signalled it by hand. */
  goonWakes: Array<{ night: number; playerId: PlayerId; alignment: Alignment; afterStep?: number }>;
  /** Token and team immediately before effects in an unfinished night action. Replay only. */
  beforeStepPlayers?: GameState['players'];
  /** Every death so far, oldest first. */
  deaths: Death[];
  /** Optional Hindu rule, announced at setup. */
  hinduSuccession: boolean;
  /**
   * Who looked dead when tonight began. The players only hear what happened in the night at
   * dawn. Keep this until the next dusk for abilities triggered by learning of a death.
   */
  deadAtDusk: PlayerId[];
  executions: Execution[];
  characterChanges: CharacterChange[];
  /** Set once the Storyteller confirms the game is over. */
  result: GameResult | null;
  /** Undefined until decided. Null means the Storyteller chose no MVP. */
  mvpId: PlayerId | null | undefined;
  /** The ability holder can be good or evil. A partner can be named by several holders. */
  twinPairs: { ownerId: PlayerId; partnerId: PlayerId }[];
  /**
   * The day comes in two parts: first everyone talks, then nominations. True once the day has
   * moved on to nominations. Back to false each dusk.
   */
  nominationsOpen: boolean;
  /** Daily votes, nominations and Gossip. Newer games track each speaker separately. */
  dayFlags: Record<number, DayFlags & { gossipIds?: PlayerId[] }>;
  /** Today's volunteers, even when too many or too few agree. Clear at dawn. */
  duchess: { day: number; visitorIds: PlayerId[]; falseInfoId: PlayerId | null } | null;
  /** Calls belong to the player for the entire game, even through character changes. */
  doomsayerCalls: Array<{
    day: number;
    callerId: PlayerId;
    targetId: PlayerId;
    alignment: Alignment;
  }>;
  /** Nominations recorded so far, oldest first (only on scripts that track them). */
  nominations: Nomination[];
  /** Dead votes counted at the table without logging the whole nomination. */
  manualDeadVotes: { playerId: PlayerId; day: number }[];
  /** Null recipients mean the Storyteller deferred the Ferryman for this day. */
  ferryman: { day: number; returned: PlayerId[] | null } | null;
  /** Includes unsuccessful calls and exiles where the Traveller survived. */
  exileCalls: PlayerId[];
  /** Donor is released on resurrection, holder on death or a manually counted vote. */
  donatedTokens: {
    donorId: PlayerId | null;
    beggarId: PlayerId | null;
    spentOn: string | null;
    day: number;
  }[];
  /** Votes the Judge made fail, including nominations tracked at the table. */
  pardons: { day: number; nomineeId: PlayerId; afterExecution: boolean }[];
  jugglerGuesses: JugglerGuesses[];
  savantVisits: SavantVisit[];
  /** Artist, Philosopher and Seamstress activations, even after a token moves. */
  savantUseCount: number;
  /** What each dead Moonchild chose (they die tonight if good). */
  moonchildChoices: Array<{
    day: number;
    moonchildId: PlayerId;
    chosenId: PlayerId;
    good?: boolean;
  }>;
  /** The Mastermind's extra day: the Demon was executed on `day`, so `day + 1` decides. */
  mastermind: { day: number; holders: PlayerId[] } | null;
  /** Players brought back to life (Professor, Shabaloth), to announce at dawn. */
  resurrections: Array<{ playerId: PlayerId; cause: CharacterId; phase: Phase }>;
  /** Each confirmed Matron turn. Older games recorded individual pairs without an actor. */
  matronTurns: Array<{
    matronId: PlayerId | null;
    pairs: [PlayerId, PlayerId][];
    worked: boolean;
    phase: Phase;
  }>;
}
