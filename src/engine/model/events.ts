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

export const gameEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('GameCreated'), gameId: id, scriptId: id }),
  /** Inserts a player at a seat index (0 = seat 1, top of the circle; clockwise). */
  z.object({
    type: z.literal('PlayerSeated'),
    playerId: id,
    name: z.string(),
    seatIndex: z.number().int().min(0),
  }),
  z.object({ type: z.literal('PlayerRenamed'), playerId: id, name: z.string() }),
  z.object({ type: z.literal('PlayerMoved'), playerId: id, seatIndex: z.number().int().min(0) }),
  z.object({ type: z.literal('PlayerRemoved'), playerId: id }),
  z.object({ type: z.literal('CharacterAssigned'), playerId: id, characterId: id }),
  z.object({ type: z.literal('CharacterCleared'), playerId: id }),
  /** The Townsfolk the Drunk believes they are (a Townsfolk not otherwise in play). */
  z.object({ type: z.literal('DrunkCharacterChosen'), playerId: id, believedCharacterId: id }),
  z.object({ type: z.literal('TravellerAlignmentSet'), playerId: id, alignment }),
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
