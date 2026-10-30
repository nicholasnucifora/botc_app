import { findCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { CharacterId } from '../model/types';
import { legalTeamCounts, MAX_PLAYERS, MIN_PLAYERS, sameCounts, type TeamCounts } from './counts';

/**
 * A bag prepared ahead of time (in the Storyteller's free time) for a script and a number of
 * players: the characters, and the Drunk's Townsfolk token if the Drunk is in. Used when a game
 * starts with that many players, and gone once that game is over.
 */
export interface PreparedBagContents {
  playerCount: number;
  characterIds: CharacterId[];
  drunkBelieves: CharacterId | null;
}

/** How many of each character type (Travellers aren't in prepared bags). */
export function bagCounts(characterIds: readonly CharacterId[]): TeamCounts {
  const counts: TeamCounts = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
  for (const id of characterIds) {
    const team = findCharacter(id)?.team;
    if (team && team in counts) counts[team as keyof TeamCounts]++;
  }
  return counts;
}

/** Why a prepared bag isn't ready to save yet, or null if it is. */
export function preparedBagProblem(
  script: Script,
  { playerCount, characterIds, drunkBelieves }: PreparedBagContents,
): string | null {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return `Bags are for ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`;
  }
  if (characterIds.length !== playerCount) {
    return `Choose ${playerCount} characters (${characterIds.length} so far).`;
  }
  const legal = legalTeamCounts(playerCount, characterIds);
  if (!legal.some((c) => sameCounts(c, bagCounts(characterIds)))) {
    return `The character types don't match ${playerCount} players.`;
  }
  if (characterIds.includes('drunk') && !drunkBelieves) {
    return 'Choose which Townsfolk token goes in instead of the Drunk.';
  }
  if (characterIds.some((id) => !script.characterIds.includes(id))) {
    return "Some of these characters aren't on this script.";
  }
  return null;
}

/** The same characters (in any order). */
export function sameCharacters(a: readonly CharacterId[], b: readonly CharacterId[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/** The game a prepared bag went into: its characters (not Travellers) and whether it's over. */
export interface BagUse {
  characterIds: readonly CharacterId[];
  finished: boolean;
}

/**
 * What happens to a prepared bag that was used in a game:
 * - "used-up": that game is over with these characters, so the bag is gone.
 * - "in-use": that game is still going with these characters.
 * - "free": the game was deleted or switched to other characters, so it can be used again.
 */
export function preparedBagStatus(
  bag: { characterIds: readonly CharacterId[] },
  use: BagUse | undefined,
): 'used-up' | 'in-use' | 'free' {
  if (!use || !sameCharacters(bag.characterIds, use.characterIds)) return 'free';
  return use.finished ? 'used-up' : 'in-use';
}
