import type { Team } from '../../data/schema';

export type { Team };

/** Official character id, e.g. "washerwoman", "imp". */
export type CharacterId = string;

/** Stable id for a person at the table (survives renames and seat moves). */
export type PlayerId = string;

export type Alignment = 'good' | 'evil';

/**
 * The alignment a character starts with. Travellers return null: the Storyteller chooses
 * their alignment. Fabled and Loric belong to the Storyteller, not a player.
 */
export function startingAlignment(team: Team): Alignment | null {
  switch (team) {
    case 'townsfolk':
    case 'outsider':
      return 'good';
    case 'minion':
    case 'demon':
      return 'evil';
    case 'traveller':
    case 'fabled':
    case 'loric':
      return null;
  }
}
