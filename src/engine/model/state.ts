import type { Alignment, CharacterId, PlayerId } from './types';

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Their true character. Null until assigned. */
  characterId: CharacterId | null;
  /**
   * The character the player believes they are. Equal to `characterId` except for the Drunk,
   * who believes they're a Townsfolk.
   */
  believedCharacterId: CharacterId | null;
  /** Chosen by the Storyteller for Travellers. Everyone else's alignment comes from their team. */
  travellerAlignment: Alignment | null;
  alive: boolean;
}

export interface StartingInfo {
  /** The character token shown, or null for "0" (Librarian with no Outsiders). */
  shownCharacterId: CharacterId | null;
  playerIds: PlayerId[];
}

/** Derived game state. Never persisted: always rebuilt from the event log. */
export interface GameState {
  id: string;
  scriptId: string;
  /** Player ids clockwise, starting from seat 1 at the top of the circle. */
  seating: PlayerId[];
  players: Record<PlayerId, PlayerState>;
  redHerringId: PlayerId | null;
  bluffs: CharacterId[];
  /** Prepared first-night info, keyed by the character it's for (e.g. "washerwoman"). */
  startingInfo: Record<CharacterId, StartingInfo>;
}
