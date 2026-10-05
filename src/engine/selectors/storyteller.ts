import type { GameState } from '../model/state';
import type { CharacterId } from '../model/types';
import { EVIL_INFO_MIN_PLAYERS } from '../setup/counts';
import { nonTravellers } from './players';

/** A Fabled or Loric is in play. */
export function hasStorytellerCharacter(state: GameState, id: CharacterId): boolean {
  return state.storytellerCharacters.includes(id);
}

/**
 * Whether the Minions and Demon get their first-night info: with 7+ players (Travellers don't
 * count), or any number with the Toymaker. Never with Tor (players don't know their characters).
 */
export function startingEvilInfo(state: GameState): boolean {
  if (hasStorytellerCharacter(state, 'tor')) return false;
  return (
    nonTravellers(state).length >= EVIL_INFO_MIN_PLAYERS ||
    hasStorytellerCharacter(state, 'toymaker')
  );
}
