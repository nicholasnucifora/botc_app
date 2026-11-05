import { getScript } from '../../../data/scripts';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { CharacterId, PlayerId } from '../../../engine/model/types';
import { hasAbility } from '../../../engine/selectors/status';

/**
 * Players with this ability right now (believed, or gained by the Philosopher): alive, or dead
 * but keeping it (the Bone Collector).
 */
export function holders(state: GameState, characterId: CharacterId): PlayerState[] {
  return state.seating
    .map((id) => state.players[id]!)
    .filter(
      (p) => hasAbility(state, p.id) && (p.gainedAbility ?? p.believedCharacterId) === characterId,
    );
}

/** Day abilities with their own tool on the Day screen (S&V). */
export type DayTool = 'savant' | 'juggler';

export const DAY_TOOLS: ReadonlyArray<{ kind: DayTool; label: string; who: string }> = [
  { kind: 'savant', label: 'Savant visit', who: 'Who is visiting as the Savant?' },
  { kind: 'juggler', label: 'Juggler guesses', who: 'Who is guessing as the Juggler?' },
];

/** Day abilities on this script: the buttons show even if nobody has them (for bluffs). */
export function dayToolsOnScript(state: GameState) {
  const ids = getScript(state.scriptId).characterIds;
  return DAY_TOOLS.filter((t) => ids.includes(t.kind));
}

/** They really have the ability (or think they do): otherwise it's a bluff, just for show. */
export function isRealUser(state: GameState, kind: DayTool, playerId: PlayerId): boolean {
  return holders(state, kind).some((p) => p.id === playerId);
}

/**
 * Nominations are recorded on scripts where it matters who nominated and voted. It goes by the
 * script, not who's in play, so the button being there gives nothing away.
 */
export function tracksNominations(state: GameState): boolean {
  const ids = getScript(state.scriptId).characterIds;
  return ids.includes('flowergirl') || ids.includes('towncrier');
}
