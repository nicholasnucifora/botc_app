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
const alignment = z.enum(['good', 'evil']);

/** What happened at a night step, for the game history and to know which steps are done. */
export const stepResultSchema = z.discriminatedUnion('kind', [
  /** The player chose these players (Poisoner, Butler, Monk, Imp, …). */
  z.object({ kind: z.literal('choice'), playerIds: z.array(id) }),
  /** The Fortune Teller chose 2 players and was told yes or no. */
  z.object({ kind: z.literal('yesno'), playerIds: z.array(id), value: z.boolean() }),
  /** A number was shown (Chef, Empath). */
  z.object({ kind: z.literal('number'), value: z.number().int().min(0) }),
  /** "1 of 2 players is a particular X" (Washerwoman, Librarian, Investigator). */
  z.object({
    kind: z.literal('oneOfTwo'),
    shownCharacterId: id.nullable(),
    playerIds: z.array(id),
  }),
  /** Info shown or step run with nothing to record (Minion/Demon info, Spy, dusk, …). */
  z.object({ kind: z.literal('done') }),
]);
export type StepResult = z.infer<typeof stepResultSchema>;

export const gameEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('GameCreated'), gameId: id, scriptId: id }),
  /** Inserts a player at a seat index (0 = seat 1, top of the circle; clockwise). */
  z.object({
    type: z.literal('PlayerSeated'),
    playerId: id,
    name: z.string(),
    seatIndex: z.number().int().min(0),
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
   * The characters in play (the tokens in the bag, plus any Travellers), and the Townsfolk token
   * that went in the bag instead of the Drunk.
   */
  z.object({
    type: z.literal('BagChosen'),
    characterIds: z.array(id),
    drunkBelieves: id.nullable(),
  }),
  z.object({ type: z.literal('RedHerringSet'), playerId: id.nullable() }),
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
  }),
  z.object({ type: z.literal('StartingInfoCleared'), characterId: id }),

  // --- Nights ------------------------------------------------------------------------------
  /** Dusk: a night begins. Reminders that last "until dusk" (e.g. Poisoned) come off. */
  z.object({ type: z.literal('NightStarted'), night: z.number().int().min(1) }),
  z.object({
    type: z.literal('NightStepCompleted'),
    night: z.number().int().min(1),
    stepId: id,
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
  }),
  z.object({ type: z.literal('ReminderRemoved'), reminderId: id }),
]);

export type GameEvent = z.infer<typeof gameEventSchema>;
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
