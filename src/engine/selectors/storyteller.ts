import type { GameState } from '../model/state';
import type { CharacterId } from '../model/types';
import { EVIL_INFO_MIN_PLAYERS } from '../setup/counts';
import { nonTravellers } from './players';

/** Tor keeps identities out of all player handoffs except the private death reveal. */
export function hiddenIdentities(state: GameState) {
  return hasStorytellerCharacter(state, 'tor');
}

/** A Fabled or Loric is in play. */
export function hasStorytellerCharacter(state: GameState, id: CharacterId): boolean {
  return state.storytellerCharacters.includes(id);
}

/** This mark belongs to the Fabled, not to the recipient's own ability. */
export function fibbinUse(state: GameState) {
  return state.reminders.find((r) => r.sourceCharacterId === 'fibbin' && r.label === 'No Ability');
}

/** The Buddhist's silence starts at dawn and is part of the discussion. */
export function veteranSilenceMs(state: GameState): number {
  return state.phase.kind === 'day' &&
    !state.nominationsOpen &&
    hasStorytellerCharacter(state, 'buddhist')
    ? 120_000
    : 0;
}

/**
 * Whether the Minions and Demon get their first-night info (and so the Demon's bluffs), for this
 * many players (Travellers don't count) with these Fabled and Loric: with 7+ players, or any
 * number with the Toymaker ("Evil players get normal starting info"). Never with Tor (players
 * don't know their characters).
 */
export function evilInfoWith(
  playerCount: number,
  storytellerCharacters: readonly CharacterId[],
): boolean {
  if (storytellerCharacters.includes('tor')) return false;
  return playerCount >= EVIL_INFO_MIN_PLAYERS || storytellerCharacters.includes('toymaker');
}

/** Whether this game's Minions and Demon get their first-night info (see evilInfoWith). */
export function startingEvilInfo(state: GameState): boolean {
  return evilInfoWith(nonTravellers(state).length, state.storytellerCharacters);
}
