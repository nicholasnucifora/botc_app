import { findCharacter } from '../../data/characters';
import type { CharacterDef } from '../../data/schema';
import type { GameState, PlayerState } from '../model/state';
import type { TeamCounts } from '../setup/counts';
import { startingAlignment, type Alignment, type PlayerId } from '../model/types';

/** Players in seat order (seat 1 first, clockwise). */
export function seatedPlayers(state: GameState): PlayerState[] {
  return state.seating.map((id) => state.players[id]!);
}

export function characterOf(player: PlayerState): CharacterDef | undefined {
  return player.characterId ? findCharacter(player.characterId) : undefined;
}

export function isTraveller(player: PlayerState): boolean {
  return characterOf(player)?.team === 'traveller';
}

/**
 * Current alignment, or null if not yet known (no character, or Traveller not yet decided). An
 * ability may have made it differ from the character's team (S&V: Snake Charmer, Fang Gu).
 */
export function alignmentOf(player: PlayerState): Alignment | null {
  if (player.alignmentOverride) return player.alignmentOverride;
  const def = characterOf(player);
  if (!def) return null;
  return def.team === 'traveller' ? player.travellerAlignment : startingAlignment(def.team);
}

/**
 * Alive as far as the table knows: the Zombuul after its first death is alive but registers
 * (and is shown) as dead.
 */
export function appearsAlive(player: PlayerState): boolean {
  return player.alive && !player.registersDead;
}

/** Players that count for setup and win conditions (everyone except Travellers). */
export function nonTravellers(state: GameState): PlayerState[] {
  return seatedPlayers(state).filter((p) => !isTraveller(p));
}

/** How many non-Travellers have each character type (the Drunk counts as an Outsider). */
export function countTeams(players: readonly PlayerState[]): TeamCounts {
  const counts: TeamCounts = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
  for (const p of players) {
    const team = characterOf(p)?.team;
    if (team && team in counts) counts[team as keyof TeamCounts]++;
  }
  return counts;
}

/** "Mia (seat 3)": how players are named in Storyteller-facing messages. */
export function playerLabel(state: GameState, playerId: PlayerId): string {
  const player = state.players[playerId];
  const seat = state.seats.indexOf(playerId) + 1;
  return `${player?.name || 'Unnamed'} (seat ${seat})`;
}

/** One-line description, e.g. "Imp", "Drunk (thinks they're the Chef)", "Gunslinger (evil Traveller)". */
export function characterSummary(player: PlayerState): string {
  const def = characterOf(player);
  if (!def) return 'no character';
  if (player.characterId === 'drunk' || player.characterId === 'lunatic') {
    const believed = player.believedCharacterId && findCharacter(player.believedCharacterId);
    return believed ? `${def.name} (thinks they're the ${believed.name})` : def.name;
  }
  if (def.team === 'traveller') {
    return `${def.name} (${player.travellerAlignment ?? 'alignment not set'} Traveller)`;
  }
  const extra = [
    player.alignmentOverride && player.alignmentOverride,
    player.gainedAbility && `with the ${findCharacter(player.gainedAbility)?.name} ability`,
  ].filter(Boolean);
  return extra.length > 0 ? `${def.name} (${extra.join(', ')})` : def.name;
}
