import type { Script } from '../../data/scripts';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import type { Registration } from '../selectors/registration';

/** Errors block starting the game; warnings are things the Storyteller should know. */
export type IssueSeverity = 'error' | 'warning';

/** Which setup step the issue belongs to, so the UI can show it in the right place. */
export type SetupSection = 'bag' | 'grimoire' | 'prep';

export interface SetupIssue {
  severity: IssueSeverity;
  section: SetupSection;
  message: string;
  /** Players the issue is about, for highlighting. */
  playerIds?: PlayerId[];
  /**
   * What the issue is about: a character id like "washerwoman", "bluffs", or "travellers" (who
   * one is for).
   */
  topic?: CharacterId | 'bluffs' | 'travellers';
}

/** What character modules get when validating setup. */
export interface SetupContext {
  /** Check only this player's current starting clue as a Fibbin answer. */
  fibbinFor?: PlayerId;
  state: GameState;
  script: Script;
  /** Players in seat order. */
  players: PlayerState[];
  /** Players whose true character is `characterId`. */
  withCharacter(characterId: CharacterId): PlayerState[];
  /** Players who wake as `characterId` (true character, or the Drunk's believed one). */
  believing(characterId: CharacterId): PlayerState[];
  registersAs(player: PlayerState, characterId: CharacterId): Registration;
  label(playerId: PlayerId): string;
}
