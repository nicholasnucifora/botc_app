import { findCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { CharacterId } from '../model/types';
import { evilInfoWith } from '../selectors/storyteller';
import {
  EVIL_INFO_MIN_PLAYERS,
  legalTeamCounts,
  MAX_PLAYERS,
  MIN_PLAYERS,
  sameCounts,
  type TeamCounts,
} from './counts';

/**
 * A bag prepared ahead of time (in the Storyteller's free time) for a script and a number of
 * players: the characters, the Drunk's Townsfolk token if the Drunk is in, any Fabled and Loric,
 * and the Demon's bluffs if they were chosen too. Used when a game starts with that many
 * players, and gone once that game is over.
 */
export interface PreparedBagContents {
  playerCount: number;
  characterIds: CharacterId[];
  drunkBelieves: CharacterId | null;
  /** Fabled and Loric for the game (the Toymaker, the Sentinel…). */
  storytellerCharacters: CharacterId[];
  /** 3 whenever the Demon will learn them, otherwise none. (Bags from before had none.) */
  bluffs: CharacterId[];
  /**
   * The Fortune Teller's red herring, as a good character in the bag: whoever gets it. Needed with
   * a Fortune Teller; optional with only a Drunk who thinks they're one.
   */
  redHerring: CharacterId | null;
}

/**
 * Whether a game with this bag has Demon bluffs: the same rule as in a game (7 or more players,
 * or the Toymaker; never with Tor).
 */
export function bagHasBluffs(
  playerCount: number,
  storytellerCharacters: readonly CharacterId[],
): boolean {
  return evilInfoWith(playerCount, storytellerCharacters);
}

/** Why a bag has no bluffs, for saying so where they'd be chosen. */
export function noBluffsReason(storytellerCharacters: readonly CharacterId[]): string {
  return storytellerCharacters.includes('tor')
    ? "No Demon bluffs: with Tor there's no Minion or Demon info."
    : `No Demon bluffs with fewer than ${EVIL_INFO_MIN_PLAYERS} players, unless the Toymaker is in (add it under Fabled & Loric).`;
}

/** What the Demon could bluff with this bag: good characters on the script that aren't in it. */
export function bluffChoices(script: Script, characterIds: readonly CharacterId[]): CharacterId[] {
  return script.characterIds.filter((id) => {
    const team = findCharacter(id)?.team;
    return (team === 'townsfolk' || team === 'outsider') && !characterIds.includes(id);
  });
}

/** Whether there's a Fortune Teller to have a red herring (a Drunk who thinks so counts). */
export function fortuneTellerIn(
  characterIds: readonly CharacterId[],
  drunkBelieves: CharacterId | null,
): boolean {
  return characterIds.includes('fortuneteller') || drunkBelieves === 'fortuneteller';
}

/** What can be the red herring: the good characters in the bag, the Fortune Teller too. */
export function redHerringChoices(characterIds: readonly CharacterId[]): CharacterId[] {
  return characterIds.filter((id) => {
    const team = findCharacter(id)?.team;
    return team === 'townsfolk' || team === 'outsider';
  });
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
  {
    playerCount,
    characterIds,
    drunkBelieves,
    storytellerCharacters,
    bluffs,
    redHerring,
  }: PreparedBagContents,
): string | null {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return `Bags are for ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`;
  }
  if (characterIds.length !== playerCount) {
    return `Choose ${playerCount} characters (${characterIds.length} so far).`;
  }
  // Some Fabled change the counts (the Sentinel).
  const legal = legalTeamCounts(playerCount, characterIds, storytellerCharacters);
  if (!legal.some((c) => sameCounts(c, bagCounts(characterIds)))) {
    return `The character types don't match ${playerCount} players.`;
  }
  if (characterIds.includes('drunk') && !drunkBelieves) {
    return 'Choose which Townsfolk token goes in instead of the Drunk.';
  }
  if (characterIds.some((id) => !script.characterIds.includes(id))) {
    return "Some of these characters aren't on this script.";
  }
  if (
    new Set(storytellerCharacters).size !== storytellerCharacters.length ||
    storytellerCharacters.some((id) => {
      const team = findCharacter(id)?.team;
      return team !== 'fabled' && team !== 'loric';
    })
  ) {
    return 'Fabled and Loric must each be in once.';
  }
  const withBluffs = bagHasBluffs(playerCount, storytellerCharacters);
  if (withBluffs && bluffs.length < 3) {
    return `Choose the Demon's 3 bluffs (${bluffs.length} so far).`;
  }
  if (bluffs.length > 0) {
    if (!withBluffs) return noBluffsReason(storytellerCharacters);
    if (bluffs.length > 3 || new Set(bluffs).size !== bluffs.length) {
      return 'Choose up to 3 different bluffs.';
    }
    const allowed = bluffChoices(script, characterIds);
    if (bluffs.some((id) => !allowed.includes(id))) {
      return "Bluffs must be good characters on this script that aren't in the bag.";
    }
  }
  if (characterIds.includes('fortuneteller') && !redHerring) {
    return "Choose the Fortune Teller's red herring.";
  }
  if (
    redHerring &&
    (!fortuneTellerIn(characterIds, drunkBelieves) ||
      !redHerringChoices(characterIds).includes(redHerring))
  ) {
    return 'The red herring must be a good character in the bag, with the Fortune Teller.';
  }
  return null;
}

/**
 * The bluffs a game starts with when it uses a prepared bag: the bag's own if it has any,
 * otherwise whatever the game had. Either way, none that are in play.
 */
export function bluffsFromBag(
  bagBluffs: readonly CharacterId[],
  current: readonly CharacterId[],
  inPlay: readonly CharacterId[],
): CharacterId[] {
  return (bagBluffs.length > 0 ? bagBluffs : current).filter((id) => !inPlay.includes(id));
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
