import { findCharacter } from '../../data/characters';
import type { GameState } from '../model/state';

export function canCopy(id: string, extras: readonly string[]) {
  const team = findCharacter(id)?.team;
  return extras.includes('pope') && (team === 'townsfolk' || team === 'outsider');
}

/** True when the bag contains more than one token of this character. */
export function repeated(ids: readonly string[], id: string) {
  return ids.indexOf(id) !== ids.lastIndexOf(id);
}

export function popeBluff(ids: readonly string[], id: string, extras: readonly string[]) {
  return canCopy(id, extras) && repeated(ids, id);
}

export function bluffAvailable(ids: readonly string[], id: string, extras: readonly string[]) {
  return !ids.includes(id) || popeBluff(ids, id, extras);
}

export function copyIssue(ids: readonly string[], extras: readonly string[]) {
  if (!extras.includes('pope') || ids.some((id) => popeBluff(ids, id, extras))) return null;
  return 'Pope needs a duplicate. Use + on a selected Townsfolk or Outsider to add a copy.';
}

/** An extra Outsider replaces a Townsfolk. The first copy needs an actual Outsider slot. */
export function extraOutsiders(ids: readonly string[], extras: readonly string[]) {
  if (!extras.includes('pope')) return 0;
  return ids.filter((id, i) => ids.indexOf(id) !== i && findCharacter(id)?.team === 'outsider')
    .length;
}

/** Pin the resulting quantity, even when the first copy was drawn by Random. */
export function adjustCopies(
  ids: readonly string[],
  pinned: readonly string[],
  id: string,
  delta: 1 | -1,
) {
  const n = ids.filter((c) => c === id).length;
  const next = delta === 1 ? [...ids, id] : ids.filter((_, i) => i !== ids.lastIndexOf(id));
  return {
    characterIds: next,
    pinned: [...pinned.filter((c) => c !== id), ...Array<string>(Math.max(0, n + delta)).fill(id)],
  };
}

/** Freeze separate wake identities at the deal, so later seating and deaths never renumber steps. */
export function popePlayers(state: GameState) {
  if (!state.storytellerCharacters.includes('pope')) return state.players;
  const players = { ...state.players };
  const seen = new Set<string>();
  for (const [i, id] of state.seating.entries()) {
    const p = players[id]!;
    const role = p.characterId === 'drunk' ? p.believedCharacterId : p.characterId;
    if (!role) continue;
    if (seen.has(role)) players[id] = { ...p, popeCopy: i + 1 };
    seen.add(role);
  }
  return players;
}
