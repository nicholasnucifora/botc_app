import { findCharacter } from '../../data/characters';
import type { CharacterDef } from '../../data/schema';
import type { GameState, PlayerState } from '../model/state';
import type { TeamCounts } from '../setup/counts';
import { startingAlignment, type Alignment, type CharacterId, type PlayerId } from '../model/types';

/** Players in seat order (seat 1 first, clockwise). */
export function seatedPlayers(state: GameState): PlayerState[] {
  return state.seating.map((id) => state.players[id]!);
}

/** Only for the private "You are" card after a role change. The Lunatic
 * believes they are evil. Real alignments, including Tor death reveals, stay unchanged. */
export function roleChangeAlignment(player: PlayerState) {
  return player.characterId === 'lunatic' || player.gainedAbility === 'lunatic'
    ? 'evil'
    : alignmentOf(player);
}

/** Keep the borrowed Lunatic token separate from the Philosopher's character. */
export function lunaticDemon(player: PlayerState) {
  const id =
    player.gainedAbility === 'lunatic'
      ? player.gainedDemon
      : player.characterId === 'lunatic'
        ? player.believedCharacterId
        : null;
  return id && findCharacter(id)?.team === 'demon' ? id : null;
}

/** The nearest Townsfolk each way round the circle from a player (alive or dead). */
export function nearestTownsfolk(state: GameState, playerId: PlayerId): PlayerId[] {
  const seating = state.seating;
  const n = seating.length;
  const i = seating.indexOf(playerId);
  const found: PlayerId[] = [];
  for (const step of [1, -1]) {
    for (let k = 1; k < n; k++) {
      const other = seating[(((i + step * k) % n) + n) % n]!;
      const team = characterOf(state.players[other]!)?.team;
      if (team !== 'townsfolk') continue;
      if (!found.includes(other)) found.push(other);
      break;
    }
  }
  return found;
}

/** Who woke for a night step with their own ability: e.g. "dreamer-philosopher" → the Philosopher. */
export function stepActor(state: GameState, stepId: string): PlayerState | undefined {
  const base = stepId.replace(/-twice$/, '');
  const characterId = stepCharacterId(stepId);
  const restored = /@b(\d+)$/.exec(base);
  if (restored) {
    const death = state.deaths[Number(restored[1])];
    return death ? state.players[death.playerId] : undefined;
  }
  const matches = seatedPlayers(state).filter(
    (p) =>
      stepIdOf(p, characterId) === base &&
      (p.gainedAbility === characterId ||
        (p.characterId === 'lunatic'
          ? characterId === 'lunatic'
          : p.believedCharacterId === characterId)),
  );
  return matches.find((p) => p.alive) ?? matches[0];
}

/** Everyone credited for this game, including Travellers who left the circle early. */
export function participants(state: GameState) {
  const present = new Set(state.seating);
  return [
    ...seatedPlayers(state),
    ...Object.values(state.players).filter((p) => !present.has(p.id) && isTraveller(p)),
  ];
}

export function characterOf(player: PlayerState): CharacterDef | undefined {
  return player.characterId ? findCharacter(player.characterId) : undefined;
}

export function isTraveller(player: PlayerState): boolean {
  return characterOf(player)?.team === 'traveller';
}

/**
 * The character whose ability a player acts as, as far as they know: one they gained (the
 * Philosopher's choice, the Apprentice's), else the character they think they are (the Drunk's
 * Townsfolk). The Lunatic acts as the Lunatic. See `abilityOf` for the one they really have.
 */
export function actsAs(player: PlayerState): CharacterId | null {
  return (
    player.gainedAbility ??
    (player.characterId === 'lunatic' ? 'lunatic' : player.believedCharacterId)
  );
}

/**
 * "is the Soldier", or for an ability they gained (the Apprentice's), "has the Soldier's ability".
 */
export function isThe(player: PlayerState, characterId: CharacterId): string {
  const name = findCharacter(characterId)?.name ?? characterId;
  return player.gainedAbility === characterId ? `has the ${name}'s ability` : `is the ${name}`;
}

/** "they're the Soldier", or "they have the Soldier's ability". */
export function theyAre(player: PlayerState, characterId: CharacterId): string {
  const name = findCharacter(characterId)?.name ?? characterId;
  return player.gainedAbility === characterId
    ? `they have the ${name}'s ability`
    : `they're the ${name}`;
}

/** The id of a player's step for an ability: "monk", or "monk-apprentice" for one they gained. */
export function stepIdOf(player: PlayerState, characterId: CharacterId): string {
  const base =
    player.gainedAbility === characterId && player.characterId
      ? `${characterId}-${player.characterId}`
      : characterId;
  const copy = player.popeCopy
    ? `@p${player.popeCopy}`
    : player.newRole?.copy
      ? `@${player.newRole.copy}`
      : '';
  const visit = player.newRole?.returnNumber ? `@r${player.newRole.returnNumber}` : '';
  return base + copy + visit;
}

/**
 * A step for this character's ability: their own ("exorcist"), gained ("exorcist-apprentice"), or
 * a second go at either, when the Barista made it work twice ("exorcist-twice").
 */
export function isStepOf(stepId: string, characterId: CharacterId): boolean {
  return stepCharacterId(stepId) === characterId;
}

/** A second go at a step: the Barista made their ability work twice ("dreamer-twice"). */
export const TWICE = '-twice';

/** Both turns count as last night's choices. Keep copies and new lives separate. */
export function chosenLastNight(
  state: GameState,
  actor: PlayerState,
  characterId: CharacterId,
  night: number,
): PlayerId[] {
  if (night <= firstNightWith(actor)) return [];
  const id = stepIdOf(actor, characterId);
  const chosen = state.completedSteps.flatMap((s) =>
    s.night === night - 1 &&
    (s.stepId === id || s.stepId === id + TWICE) &&
    s.result.kind === 'choice'
      ? s.result.playerIds
      : [],
  );
  return [...new Set(chosen)];
}

/** The character whose ability a step is: "dreamer" for "dreamer-philosopher-twice". */
export function stepCharacterId(stepId: string): string {
  return stepId
    .replace(/-twice$/, '')
    .replace(/@b\d+$/, '')
    .replace(/@r\d+$/, '')
    .replace(/@p?\d+$/, '')
    .replace(/-(philosopher|apprentice)$/, '');
}

/**
 * Their first night with the ability they act as: night 1, or the night they gained it (an
 * Apprentice who joined later). Abilities that only work on the first night work then.
 */
export function firstNightWith(player: PlayerState): number {
  return (player.gainedAbility && player.gainedNight) || player.newRole?.night || 1;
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

/**
 * How players are named in the Storyteller's messages: just their name ("Mia"), which the app
 * shows with their photo. Only when two players share a name does it say which seat ("Mia (seat
 * 3)"), since then the name alone can't tell them apart.
 */
export function playerLabel(state: GameState, playerId: PlayerId): string {
  const name = state.players[playerId]?.name || 'Unnamed';
  const same = (other: string | undefined) =>
    (other ?? '').trim().toLowerCase() === name.trim().toLowerCase();
  const shared = state.seating.some((id) => id !== playerId && same(state.players[id]?.name));
  return shared && state.seats.includes(playerId)
    ? `${name} (seat ${state.seats.indexOf(playerId) + 1})`
    : name;
}

/** One-line description, e.g. "Imp", "Drunk (thinks they're the Chef)", "Gunslinger (evil Traveller)". */
export function characterSummary(player: PlayerState): string {
  const def = characterOf(player);
  if (!def) return 'no character';
  if (player.characterId === 'drunk' || player.characterId === 'lunatic') {
    const believed = player.believedCharacterId && findCharacter(player.believedCharacterId);
    return believed ? `${def.name} (thinks they're the ${believed.name})` : def.name;
  }
  const extra = [
    def.team === 'traveller'
      ? `${player.travellerAlignment ?? 'alignment not set'} Traveller`
      : player.alignmentOverride,
    player.gainedAbility && `with the ${findCharacter(player.gainedAbility)?.name} ability`,
  ].filter(Boolean);
  return extra.length > 0 ? `${def.name} (${extra.join(', ')})` : def.name;
}
