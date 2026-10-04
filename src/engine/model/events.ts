import type { Alignment, CharacterId, PlayerId } from './types';

/**
 * Everything the Storyteller does is recorded as one of these events. The game state is never
 * stored directly: it's always rebuilt by replaying the events (see reducer.ts). That gives
 * undo, crash-safe saving and a full game history for free.
 *
 * Events are facts the Storyteller has confirmed. Once released, an event's shape must not
 * change incompatibly: old saved games replay these. Add new event types instead, or migrate.
 */
export type GameEvent =
  | { type: 'GameCreated'; gameId: string; scriptId: string }
  /** Inserts a player at a seat index (0 = seat 1, top of the circle; clockwise). */
  | { type: 'PlayerSeated'; playerId: PlayerId; name: string; seatIndex: number }
  | { type: 'PlayerRenamed'; playerId: PlayerId; name: string }
  | { type: 'PlayerMoved'; playerId: PlayerId; seatIndex: number }
  | { type: 'PlayerRemoved'; playerId: PlayerId }
  | { type: 'CharacterAssigned'; playerId: PlayerId; characterId: CharacterId }
  | { type: 'CharacterCleared'; playerId: PlayerId }
  /** The Townsfolk the Drunk believes they are (a Townsfolk not otherwise in play). */
  | { type: 'DrunkCharacterChosen'; playerId: PlayerId; believedCharacterId: CharacterId }
  | { type: 'TravellerAlignmentSet'; playerId: PlayerId; alignment: Alignment }
  | { type: 'RedHerringSet'; playerId: PlayerId | null }
  | { type: 'BluffsSet'; characterIds: CharacterId[] }
  /**
   * Prepared first-night info for a "1 of 2 players" character (Washerwoman, Librarian,
   * Investigator), keyed by the character the info is for. `shownCharacterId` null means "0"
   * (the Librarian with no Outsiders in play).
   */
  | {
      type: 'StartingInfoSet';
      characterId: CharacterId;
      shownCharacterId: CharacterId | null;
      playerIds: PlayerId[];
    };

export type GameEventType = GameEvent['type'];

/** An event as stored in the game log. */
export interface LoggedEvent {
  /** Position in the log, starting at 1. */
  seq: number;
  /** ISO timestamp of when the Storyteller confirmed it. */
  at: string;
  event: GameEvent;
}
