import { getScript } from '../../../data/scripts';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { CharacterId, PlayerId } from '../../../engine/model/types';
import { abilityUsed } from '../../../engine/selectors/status';

/** Living players with this ability (believed, or gained by the Philosopher). */
export function holders(state: GameState, characterId: CharacterId): PlayerState[] {
  return state.seating
    .map((id) => state.players[id]!)
    .filter((p) => p.alive && (p.gainedAbility ?? p.believedCharacterId) === characterId);
}

/** The Juggler can guess on their first day only. */
export function jugglerCanGuess(state: GameState, juggler: PlayerState, day: number): boolean {
  return !state.jugglerGuesses.some((g) => g.jugglerId === juggler.id && g.day < day);
}

/** Day abilities used by visiting or talking to the Storyteller (S&V). */
export type DayTool = 'savant' | 'artist' | 'juggler';

export const DAY_TOOLS: ReadonlyArray<{ kind: DayTool; label: string; who: string }> = [
  { kind: 'savant', label: 'Savant visit', who: 'Who is visiting as the Savant?' },
  { kind: 'artist', label: 'Artist question', who: 'Who is asking as the Artist?' },
  { kind: 'juggler', label: 'Juggler guesses', who: 'Who is guessing as the Juggler?' },
];

/** Day abilities on this script: the buttons show even if nobody has them (for bluffs). */
export function dayToolsOnScript(state: GameState) {
  const ids = getScript(state.scriptId).characterIds;
  return DAY_TOOLS.filter((t) => ids.includes(t.kind));
}

/** Players who really have this day ability and can still use it today. */
export function realUsers(state: GameState, kind: DayTool, day: number): PlayerState[] {
  return holders(state, kind).filter((p) =>
    kind === 'artist'
      ? !abilityUsed(state, p.id, 'artist')
      : kind === 'juggler'
        ? jugglerCanGuess(state, p, day)
        : true,
  );
}

/** They really have the ability (or think they do): otherwise it's a bluff, just for show. */
export function isRealUser(state: GameState, kind: DayTool, playerId: PlayerId): boolean {
  return holders(state, kind).some((p) => p.id === playerId);
}
