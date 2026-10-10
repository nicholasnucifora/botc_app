import { characterModule } from '../characters/registry';
import type { CharacterId } from '../model/types';

/** How many of each character type go in the bag. Travellers are never counted. */
export interface TeamCounts {
  townsfolk: number;
  outsider: number;
  minion: number;
  demon: number;
}

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;
export const MAX_TRAVELLERS = 5;

/** Minion Info and Demon Info (including bluffs) only happen with this many players or more. */
export const EVIL_INFO_MIN_PLAYERS = 7;

/** The official setup table (printed on every script sheet). */
const BASE_COUNTS: Readonly<Record<number, TeamCounts>> = {
  5: { townsfolk: 3, outsider: 0, minion: 1, demon: 1 },
  6: { townsfolk: 3, outsider: 1, minion: 1, demon: 1 },
  7: { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
  8: { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
  9: { townsfolk: 5, outsider: 2, minion: 1, demon: 1 },
  10: { townsfolk: 7, outsider: 0, minion: 2, demon: 1 },
  11: { townsfolk: 7, outsider: 1, minion: 2, demon: 1 },
  12: { townsfolk: 7, outsider: 2, minion: 2, demon: 1 },
  13: { townsfolk: 9, outsider: 0, minion: 3, demon: 1 },
  14: { townsfolk: 9, outsider: 1, minion: 3, demon: 1 },
  15: { townsfolk: 9, outsider: 2, minion: 3, demon: 1 },
};

/** Counts before any setup abilities, for a number of non-Traveller players. */
export function baseTeamCounts(playerCount: number): TeamCounts {
  const counts = BASE_COUNTS[playerCount];
  if (!counts) {
    throw new RangeError(
      `${playerCount} players is outside ${MIN_PLAYERS}–${MAX_PLAYERS} (Travellers not counted)`,
    );
  }
  return { ...counts };
}

/** Counts after setup abilities of the characters in play (e.g. Baron: +2 Outsiders). */
/**
 * Every legal set of counts: the standard one, plus any a Fabled or Loric allows (the Sentinel:
 * 1 more or 1 fewer Outsider).
 */
export function legalTeamCounts(
  playerCount: number,
  inPlay: Iterable<CharacterId>,
  storytellerCharacters: readonly CharacterId[] = [],
): TeamCounts[] {
  let options = [expectedTeamCounts(playerCount, inPlay)];
  // Setup abilities where the Storyteller picks one of several (the Godfather).
  for (const id of new Set(inPlay)) {
    const choices = characterModule(id).setupChoices;
    if (choices) options = options.flatMap((c) => choices(c));
  }
  return [
    ...options,
    ...storytellerCharacters.flatMap((id) =>
      options.flatMap((c) => characterModule(id).setupVariants?.(c) ?? []),
    ),
  ];
}

export function sameCounts(a: TeamCounts, b: TeamCounts): boolean {
  return (
    a.townsfolk === b.townsfolk &&
    a.outsider === b.outsider &&
    a.minion === b.minion &&
    a.demon === b.demon
  );
}

export function expectedTeamCounts(playerCount: number, inPlay: Iterable<CharacterId>): TeamCounts {
  let counts = baseTeamCounts(playerCount);
  for (const id of new Set(inPlay)) {
    const modifier = characterModule(id).setupModifier;
    if (modifier) counts = modifier(counts);
  }
  return counts;
}
