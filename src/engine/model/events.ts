import { customScriptSchema, matchesSheet } from '../../data/scripts/custom';
import { z } from 'zod';

/**
 * Everything the Storyteller does is recorded as one of these events. The game state is never
 * stored directly: it's always rebuilt by replaying the events (see reducer.ts). That gives
 * undo, crash-safe saving and a full game history for free.
 *
 * Events are facts the Storyteller has confirmed. The schemas double as the saved-game format,
 * so once released an event's shape must not change incompatibly: add a new event type or a
 * save-format migration instead.
 */

const id = z.string().min(1);
export const ZENOMANCER_NOTE_LENGTH = 600;
const privateNote = z.string().trim().min(1).max(ZENOMANCER_NOTE_LENGTH);
export const houseRuleSchema = z.string().trim().min(1).max(600);
export const bootleggerSchema = z.object({
  characterIds: z.array(id).max(200),
  rules: z.array(houseRuleSchema).max(50),
});
export type Bootlegger = z.infer<typeof bootleggerSchema>;
const alignment = z.enum(['good', 'evil']);
const consequence = z.object({
  note: z.string().trim().min(1),
  when: z.enum(['now', 'night', 'day', 'nominations']),
  /** Offer a separate decision at the next attack, never change it silently. */
  attack: z.boolean().optional(),
});
export type Consequence = z.infer<typeof consequence>;
/** Only manual choices belong in the bag. Automatic counts follow the characters. */
export const outsiderChoicesSchema = z.record(
  z.string(),
  z.union([z.literal(-1), z.literal(0), z.literal(1)]),
);
export type OutsiderChoices = z.infer<typeof outsiderChoicesSchema>;

/** What happened at a night step, for the game history and to know which steps are done. */
export const stepResultSchema = z.discriminatedUnion('kind', [
  /** One shared count, locked in before waking anyone. */
  z.object({
    kind: z.literal('duchess'),
    visitorIds: z.array(id).length(3),
    falseInfoId: id,
    evil: z.number().int().min(0).max(3),
    wrong: z.number().int().min(0).max(3),
  }),
  /** The player chose these players (Poisoner, Butler, Monk, Imp, …). */
  z.object({ kind: z.literal('choice'), playerIds: z.array(id) }),
  /** The Fortune Teller chose 2 players and was told yes or no. */
  z.object({ kind: z.literal('yesno'), playerIds: z.array(id), value: z.boolean() }),
  /** A number was shown (Chef, Empath), about the players chosen if any (Chambermaid). */
  z.object({
    kind: z.literal('number'),
    value: z.number().int().min(0),
    playerIds: z.array(id).optional(),
  }),
  /** "1 of 2 players is a particular X" (Washerwoman, Librarian, Investigator). */
  z.object({
    kind: z.literal('oneOfTwo'),
    shownCharacterId: id.nullable(),
    playerIds: z.array(id),
  }),
  /**
   * A character token was shown about a player (Ravenkeeper: the player they chose; Undertaker:
   * the player executed today).
   */
  z.object({ kind: z.literal('character'), playerIds: z.array(id), characterId: id }),
  /** Dreamer: a good and an evil character token shown about a player (one is theirs). */
  z.object({ kind: z.literal('pair'), playerIds: z.array(id), characterIds: z.array(id) }),
  /** A character was chosen without choosing players (Philosopher), or with them (Cerenovus). */
  z.object({
    kind: z.literal('picked'),
    playerIds: z.array(id),
    characterId: id.nullable(),
  }),
  /** Players pointed out to them. A false clue may name someone other than the grandchild. */
  z.object({
    kind: z.literal('players'),
    playerIds: z.array(id),
    shownCharacterId: id.optional(),
    grandchildId: id.optional(),
  }),
  /** The player chose not to use their ability tonight (Seamstress, Philosopher, …). */
  z.object({ kind: z.literal('declined'), toymaker: z.literal(true).optional() }),
  /** Info shown or step run with nothing to record (Minion/Demon info, Spy, dusk, …). */
  z.object({ kind: z.literal('done'), toymaker: z.literal(true).optional() }),
]);
export type StepResult = z.infer<typeof stepResultSchema>;

export const gameEventSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('GameCreated'),
      gameId: id,
      scriptId: id,
      customScript: customScriptSchema.optional(),
    })
    .refine(matchesSheet),
  /**
   * Inserts a player at a seat index (0 = seat 1; clockwise), e.g. a Traveller joining mid-game,
   * optionally linked to the friends list.
   */
  z.object({
    type: z.literal('PlayerSeated'),
    playerId: id,
    name: z.string(),
    seatIndex: z.number().int().min(0),
    rosterId: id.nullable().optional(),
  }),
  /** Seats a new player in an empty seat (setup), optionally linked to the friends list. */
  z.object({
    type: z.literal('PlayerSat'),
    playerId: id,
    name: z.string(),
    rosterId: id.nullable(),
    seatIndex: z.number().int().min(0),
  }),
  /** Takes a player out of the game, leaving their seat empty. */
  z.object({ type: z.literal('PlayerUnseated'), playerId: id }),
  /**
   * The whole circle, clockwise from seat 1 (the first seat clockwise from the Storyteller):
   * every current player exactly once, null for empty seats. Covers laying out seats, adding
   * or removing empty seats, swapping players and rotating the table.
   */
  z.object({ type: z.literal('SeatsArranged'), seats: z.array(id.nullable()) }),
  /**
   * Where the Storyteller sits on screen: a slot round the circle (0 = top, clockwise), with
   * seat 1 in the next slot clockwise. Display only: it never changes who neighbours whom.
   */
  z.object({ type: z.literal('StorytellerPositioned'), slot: z.number().int().min(0) }),
  z.object({ type: z.literal('PlayerRenamed'), playerId: id, name: z.string() }),
  z.object({ type: z.literal('PlayerMoved'), playerId: id, seatIndex: z.number().int().min(0) }),
  z.object({ type: z.literal('PlayerRemoved'), playerId: id }),
  z.object({ type: z.literal('CharacterAssigned'), playerId: id, characterId: id }),
  z.object({ type: z.literal('CharacterCleared'), playerId: id }),
  /**
   * Two players swap characters (including the Drunk's believed Townsfolk and a Traveller's
   * alignment), e.g. when the Storyteller drags a token onto another seat.
   */
  z.object({ type: z.literal('CharactersSwapped'), playerIds: z.tuple([id, id]) }),
  /** The Townsfolk the Drunk believes they are (a Townsfolk not otherwise in play). */
  z.object({ type: z.literal('DrunkCharacterChosen'), playerId: id, believedCharacterId: id }),
  z.object({ type: z.literal('TravellerAlignmentSet'), playerId: id, alignment }),
  /**
   * Who a Traveller in the bag is for, as the Storyteller said when adding it: one person (say,
   * someone who has to leave early), or null for someone at random, drawn like everyone else's
   * character. With the side they're putting them on, if they've decided. Setup only.
   */
  z.object({
    type: z.literal('TravellerPlanned'),
    characterId: id,
    playerId: id.nullable(),
    alignment: alignment.nullable(),
  }),
  /**
   * A house rule some groups play with, not in the official rules: when characters are handed
   * out on the phone, this player may put theirs back and draw a different one, this many times
   * (0 takes it away again).
   */
  z.object({
    type: z.literal('RerollsAllowed'),
    playerId: id,
    rerolls: z.number().int().min(0).max(9),
  }),
  /**
   * Another house rule, not in the official rules: when characters are handed out on the phone,
   * this player draws a good (or evil) character if there's one left. Null takes it away again.
   */
  z.object({ type: z.literal('DrawSideSet'), playerId: id, alignment: alignment.nullable() }),
  /**
   * The characters in play (the tokens in the bag, plus any Travellers), and the Townsfolk token
   * that went in the bag instead of the Drunk.
   */
  z.object({
    type: z.literal('BagChosen'),
    outsiderChoices: outsiderChoicesSchema.optional(),
    characterIds: z.array(id),
    drunkBelieves: id.nullable(),
    /** The ones the Storyteller picked themselves, which a random bag builds around. */
    pinned: z.array(id).optional(),
  }),
  /** Changing a target alone never re-deals or unlocks the characters. */
  z.object({ type: z.literal('BagOutsidersSet'), choices: outsiderChoicesSchema }),
  /**
   * The characters came from one of the Storyteller's prepared bags. It's only used up when the
   * game starts, so the Storyteller can still change their mind until then.
   */
  z.object({
    type: z.literal('PreparedBagChosen'),
    bagId: id,
    /** Who made the bag, noted here because the bag is deleted once the game is over. */
    preparedBy: id.nullable().optional(),
    preparedByName: z.string().optional(),
  }),
  /**
   * Who's storytelling this game: noted when it's set up and again when it starts, so a game
   * always shows who ran it, whoever is storytelling on the phone later.
   */
  z.object({
    type: z.literal('StorytellerSet'),
    rosterId: id.nullable(),
    name: z.string(),
    /** A missing credit confirmed in review stays with the game even if play is undone. */
    recordedLater: z.literal(true).optional(),
  }),
  z.object({
    type: z.literal('KnavesSet'),
    rosterId: id.nullable(),
    name: z.string().trim().min(1),
    liar: z.enum(['first', 'second']),
  }),
  z.object({ type: z.literal('KnavesSwitched') }),
  /**
   * Everyone was handed their character on the phone, seat by seat, so seats and characters are
   * now fixed (changing the bag undoes this).
   */
  z.object({ type: z.literal('CharactersHandedOut') }),
  z.object({ type: z.literal('RedHerringSet'), playerId: id.nullable() }),
  /**
   * The Fortune Teller's red herring chosen as a character, with the bag, before anyone has
   * theirs: whoever ends up with it is the red herring. Null clears it. Setup only.
   */
  z.object({ type: z.literal('RedHerringRoleSet'), characterId: id.nullable() }),
  z.object({ type: z.literal('BluffsSet'), characterIds: z.array(id) }),
  /**
   * Prepared first-night info for a "1 of 2 players" character (Washerwoman, Librarian,
   * Investigator), keyed by the character the info is for. `shownCharacterId` null means "0"
   * (the Librarian with no Outsiders in play).
   */
  z.object({
    type: z.literal('StartingInfoSet'),
    characterId: id,
    shownCharacterId: id.nullable(),
    playerIds: z.array(id),
    /** Whose it is, when they gained the ability (an Apprentice): kept apart from anyone else's. */
    playerId: id.optional(),
  }),
  z.object({
    type: z.literal('StartingInfoCleared'),
    characterId: id,
    playerId: id.optional(),
  }),

  // --- Nights ------------------------------------------------------------------------------
  /** Dusk: a night begins. Reminders that last "until dusk" (e.g. Poisoned) come off. */
  z.object({ type: z.literal('NightStarted'), night: z.number().int().min(1) }),
  z.object({
    type: z.literal('NightStepCompleted'),
    night: z.number().int().min(1),
    stepId: id,
    wokePlayerId: id.nullable().optional(),
    result: stepResultSchema,
  }),
  /** Dawn: the night ends and the day begins. Reminders that last "until dawn" come off. */
  z.object({ type: z.literal('DawnReached'), night: z.number().int().min(1) }),
  z.object({
    type: z.literal('ReminderAdded'),
    reminderId: id,
    playerId: id,
    label: z.string(),
    sourceCharacterId: id,
    sourcePlayerId: id.nullable(),
    expires: z.enum(['dusk', 'dawn', 'never']),
    linkedMinionId: id.optional(),
    /** Also comes off at the dusk that starts this night (the Courtier's 3 nights and days). */
    untilNight: z.number().int().min(1).optional(),
  }),
  z.object({ type: z.literal('ReminderRemoved'), reminderId: id }),

  // --- Deaths and days ---------------------------------------------------------------------
  /** The talking part of the day is over: on to nominations. */
  z.object({ type: z.literal('NominationsOpened') }),
  /** Back to the talking part of the day. Anything already recorded stays. */
  z.object({ type: z.literal('NominationsClosed') }),
  /** The public call is spent even if the chosen player survives. */
  z.object({ type: z.literal('DoomsayerCalled'), callerId: id, targetId: id, alignment }),
  /**
   * A player is executed (by vote, or straight away by the Virgin). At most one a day. Executing
   * a dead player still counts as the day's execution, but nobody dies.
   */
  z.object({
    type: z.literal('Executed'),
    /** The optional Spy or Recluse ruling, only for this Godfather check. */
    outsiderForGodfather: z.boolean().optional(),
    playerId: id,
    /**
     * They were executed but didn't die (Tea Lady, Sailor, Fool, Devil's Advocate, Pacifist):
     * still the day's execution.
     */
    survived: z.boolean().optional(),
    savedBy: z.enum(['ventriloquist', 'pacifist', 'tealady']).optional(),
  }),
  z.object({ type: z.literal('TravellerLeft'), playerId: id }),
  z.object({ type: z.literal('ExileFailed'), playerId: id }),
  /** A Traveller is exiled, and dies. Exile is not an execution. */
  z.object({
    type: z.literal('Exiled'),
    outsiderForGodfather: z.boolean().optional(),
    playerId: id,
    /** They were exiled but didn't die (the Fool, the Sailor, the Tea Lady, a funny Deviant). */
    survived: z.boolean().optional(),
  }),
  /** A player dies other than by execution or exile. */
  z.object({
    type: z.literal('PlayerDied'),
    outsiderForGodfather: z.boolean().optional(),
    playerId: id,
    /** The Sage needs the actual attacker even after a Barber swap. */
    killerId: id.optional(),
    /** "left": they had to leave the game early. */
    cause: z.enum([
      'demon',
      'slayer',
      'gnome',
      'gangster',
      'doomsayer',
      'hellslibrarian',
      'gunslinger',
      'witch',
      'assassin',
      'left',
      'other',
    ]),
  }),
  /**
   * The Zombuul's first death: announced and shown as dead, but they live on (and still
   * attack). `cause` is how they "died".
   */
  z.object({
    type: z.literal('PlayerSeemedToDie'),
    playerId: id,
    cause: z.enum([
      'execution',
      'demon',
      'slayer',
      'gnome',
      'gangster',
      'doomsayer',
      'hellslibrarian',
      'gunslinger',
      'witch',
      'assassin',
      'other',
    ]),
  }),
  /** Night visits use NightStepCompleted. This records an immediate private reveal. */
  z.object({ type: z.literal('TorDeathShown'), playerId: id }),
  /** A Hindu choice is private until the new Traveller has been told. */
  z.object({ type: z.literal('HinduSuccessionSet'), enabled: z.boolean() }),
  z.object({
    type: z.literal('HinduReincarnated'),
    playerId: id,
    characterId: id,
    heirId: id.optional(),
  }),
  z.object({ type: z.literal('HinduIntroduced'), playerId: id }),
  /** A dead player comes back to life by an ability (Professor, Shabaloth). */
  z.object({ type: z.literal('PlayerResurrected'), playerId: id, cause: id }),
  /** An ability changed a player's alignment without changing their character (the Goon). */
  z.object({
    type: z.literal('AlignmentChanged'),
    playerId: id,
    alignment,
    cause: id,
    /** Older games gave the signal in person, without a separate handoff. */
    showTeam: z.literal(true).optional(),
  }),
  /** A player gained another character's ability (the Apprentice). */
  z.object({ type: z.literal('AbilityGained'), playerId: id, characterId: id, cause: id }),
  /** A correction: a player marked dead by mistake is alive again. */
  z.object({ type: z.literal('PlayerRevived'), playerId: id }),
  /**
   * The Matron had 2 players swap seats (by day). Their neighbours change from now on, for every
   * ability.
   */
  z.object({ type: z.literal('SeatsSwapped'), playerIds: z.tuple([id, id]) }),
  /** One consecutive set of swaps, including an impaired Matron's attempt. */
  z.object({
    type: z.literal('MatronChose'),
    matronId: id,
    pairs: z
      .array(z.tuple([id, id]))
      .min(1)
      .max(3),
    worked: z.boolean(),
  }),
  /** The Slayer used their once-per-game shot (whatever it did). */
  z.object({ type: z.literal('SlayerShot'), slayerId: id, targetId: id }),
  /** The Virgin was nominated for the first time (whatever it did). */
  z.object({
    type: z.literal('VirginNominated'),
    virginId: id,
    nominatorId: id,
    byStoryteller: z.literal(true).optional(),
  }),
  /**
   * A player's character changes mid-game, e.g. the Scarlet Woman or a Minion becoming the Imp.
   * `cause` is the character whose ability did it.
   */
  z.object({
    type: z.literal('CharacterChanged'),
    playerId: id,
    characterId: id,
    cause: id,
    /**
     * Their alignment afterwards, when the ability changes it (Snake Charmer, Fang Gu). Left out,
     * it stays what it was (Pit-Hag, Barber, Scarlet Woman).
     */
    alignment: alignment.optional(),
  }),
  /** A separate choice per Evil Twin ability. Older logs only recorded the partner. */
  z.object({ type: z.literal('TwinChosen'), ownerId: id.optional(), playerId: id.nullable() }),
  /**
   * Things the Storyteller notes during the day for night abilities: whether a Demon voted
   * (Flowergirl), whether a Minion nominated (Town Crier), whether the Gossip's statement was
   * true.
   */
  z.object({
    type: z.literal('DayFlagSet'),
    flag: z.enum(['demonVoted', 'minionNominated', 'gossipTrue']),
    value: z.boolean(),
    /** Older Gossip records only had one switch for the table. */
    playerId: id.optional(),
  }),
  /** The Philosopher gained another good character's ability. */
  z.object({
    type: z.literal('PhilosopherChose'),
    playerId: id,
    characterId: id,
    believedDemon: id.optional(),
  }),
  /** The Juggler's public guesses (up to 5), each a player and a character. */
  z.object({
    type: z.literal('JugglerGuessed'),
    jugglerId: id,
    guesses: z.array(z.object({ playerId: id, characterId: id })).max(5),
  }),
  /**
   * A player nominated another for execution, as it happened (Flowergirl, Town Crier). Calling
   * for a Traveller's exile isn't a nomination, so it's never recorded here.
   */
  z.object({
    type: z.literal('NominationMade'),
    nominationId: id,
    nominatorId: id,
    nomineeId: id,
  }),
  /** A hand went up on a nomination (or the Storyteller took it back: `voted` false). */
  z.object({
    type: z.literal('VoteRecorded'),
    nominationId: id,
    voterId: id,
    voted: z.boolean(),
    /** Older logs used the current table for each hand. */
    fixedRound: z.literal(true).optional(),
  }),
  /** A dead vote counted at the table, independently of recorded nominations. */
  z.object({ type: z.literal('DeadVoteSet'), playerId: id, spent: z.boolean() }),
  /** The Storyteller decides which day is the final day, once at dawn or during the day. */
  z.object({ type: z.literal('FerrymanDecided'), finalDay: z.boolean() }),
  z.object({ type: z.literal('VoteTokenGiven'), beggarId: id, playerId: id, alignment }),
  z.object({ type: z.literal('BeggarVoted'), beggarId: id }),
  /** A nomination recorded by mistake. */
  z.object({ type: z.literal('NominationRemoved'), nominationId: id }),
  /** A Judge's declaration. Execution and the spent ability are recorded separately. */
  z.object({
    type: z.literal('JudgeRuled'),
    judgeId: id,
    nomineeId: id,
    verdict: z.enum(['pass', 'fail']),
    worked: z.boolean(),
  }),
  /**
   * The Savant's visit: the two things they were told, and which were true (`truths` is missing
   * from games saved before it was recorded).
   */
  z.object({
    type: z.literal('SavantTold'),
    savantId: id,
    statements: z.array(z.string()),
    truths: z.array(z.boolean()).optional(),
  }),
  /** Private goals can be prepared before the player receives the note. */
  z.object({
    type: z.literal('ZenomancerGoalSet'),
    playerId: id,
    goal: privateNote,
    given: z.boolean(),
  }),
  z.object({ type: z.literal('ZenomancerGoalAchieved'), playerId: id }),
  z.object({ type: z.literal('ZenomancerCluePrepared'), playerId: id, clue: privateNote }),
  /** Null means the Storyteller gave the information verbally without writing it down. */
  z.object({ type: z.literal('ZenomancerClueGiven'), playerId: id, clue: privateNote.nullable() }),
  z.object({ type: z.literal('ZenomancerGoalRemoved'), playerId: id }),
  /** Review-only details. Effects are recorded separately, in the same action. */
  z.object({
    type: z.literal('KnaveAnswered'),
    playerId: id,
    speaker: z.enum(['first', 'second']),
    rule: z.enum(['truth', 'lie', 'true', 'false', 'any']),
  }),
  z.object({
    type: z.literal('AttackChanged'),
    source: z.enum(['angel', 'hellslibrarian']),
    demonId: id,
    targetId: id,
    redirectId: id.nullable(),
  }),
  z.object({ type: z.literal('TeaLadySaved'), playerId: id, ladyId: id }),
  z.object({ type: z.literal('StormCatcherSaved'), playerId: id }),
  z.object({
    type: z.literal('LibrarianRuling'),
    playerId: id,
    outcome: z.enum(['no-consequence', 'survived']),
  }),
  z.object({
    type: z.literal('TeamChangeBlocked'),
    source: z.enum(['spiritofivory', 'revolutionary']),
    playerIds: z.array(id).min(1).max(2),
  }),
  /** The Artist's question was answered (for the game's history). */
  z.object({
    type: z.literal('ArtistAnswered'),
    artistId: id,
    answer: z.enum(['yes', 'no', 'unknown']),
  }),
  /** The dead Klutz chose a player. */
  z.object({
    type: z.literal('KlutzChose'),
    klutzId: id,
    chosenId: id,
    good: z.boolean().optional(),
  }),
  /** The dead Moonchild chose a player: if good, they die tonight. */
  z.object({
    type: z.literal('MoonchildChose'),
    moonchildId: id,
    chosenId: id,
    good: z.boolean().optional(),
  }),
  /**
   * The Demon was executed while the Mastermind lives: the game goes on for one more day, and
   * whoever is executed then loses for their team.
   */
  z.object({ type: z.literal('MastermindTriggered') }),
  /**
   * A Fabled or Loric joins the game: a Storyteller character that changes the rules for
   * everyone, added at setup or mid-game.
   */
  z.object({ type: z.literal('StormCatcherNamed'), characterId: id.nullable() }),
  z.object({ type: z.literal('BootleggerSet'), choices: bootleggerSchema }),
  z.object({ type: z.literal('StorytellerCharacterAdded'), characterId: id }),
  z.object({ type: z.literal('RevolutionariesPaired'), playerIds: z.tuple([id, id]) }),
  z.object({ type: z.literal('RevolutionaryDrawSet'), draw: z.enum(['random', 'good', 'evil']) }),
  z.object({ type: z.literal('RevolutionaryWakeSet'), together: z.boolean() }),
  z.object({
    type: z.literal('RevolutionaryRegistered'),
    playerId: id,
    characterId: id.nullable(),
    alignment: alignment.nullable(),
  }),
  z.object({ type: z.literal('FiddlerStarted'), demonId: id }),
  z.object({ type: z.literal('FiddlerPicked'), playerId: id }),
  z.object({ type: z.literal('FiddlerRevealed') }),
  z.object({
    type: z.literal('FiddlerCounted'),
    index: z.union([z.literal(0), z.literal(1)]),
    hands: z.number().int().nonnegative(),
  }),
  z.object({ type: z.literal('StorytellerCharacterRemoved'), characterId: id }),
  z.object({ type: z.literal('FiascoReminderSet'), mode: z.enum(['announce', 'hidden']) }),
  z.object({
    type: z.literal('DuchessVisitorsSet'),
    visitorIds: z.array(id),
    falseInfoId: id.nullable(),
  }),
  z.object({ type: z.literal('AngelProtectionSet'), playerIds: z.array(id) }),
  z.object({
    type: z.literal('AngelConsequenceSet'),
    deathIndex: z.number().int().nonnegative(),
    reminder: consequence.extend({ playerId: id }).nullable(),
  }),
  z.object({
    type: z.literal('LibrarianConsequenceSet'),
    playerId: id,
    reminderId: id,
    /** 'later' leaves a decision pending. null dismisses just this reminder. */
    reminder: z.union([consequence, z.literal('later')]).nullable(),
  }),
  /** Older null awards meant "remove". Only an explicit decline closes the question. */
  z.object({
    type: z.literal('MvpSet'),
    playerId: id.nullable(),
    declined: z.literal(true).optional(),
  }),
  /** The Storyteller confirmed the game is over. */
  z.object({ type: z.literal('GameEnded'), winner: alignment, reason: z.string() }),
]);

export type GameEvent = z.infer<typeof gameEventSchema>;
export type AngelReminder = NonNullable<
  Extract<GameEvent, { type: 'AngelConsequenceSet' }>['reminder']
>;
export type MvpChoice = Extract<GameEvent, { type: 'MvpSet' }>;
export type RevolutionaryRegistration = Extract<GameEvent, { type: 'RevolutionaryRegistered' }>;
export type GameEventType = GameEvent['type'];

export const loggedEventSchema = z.object({
  /** Position in the log, starting at 1. */
  seq: z.number().int().min(1),
  /**
   * Which Storyteller action this event belongs to. One tap can record several events (e.g.
   * moving a character from one player to another), and undo reverts the whole action.
   */
  action: z.number().int().min(1),
  /** ISO timestamp of when the Storyteller confirmed it. */
  at: z.string(),
  event: gameEventSchema,
});

/** An event as stored in the game log. */
export type LoggedEvent = z.infer<typeof loggedEventSchema>;
