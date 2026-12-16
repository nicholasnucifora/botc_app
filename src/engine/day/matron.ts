import type { GameState } from '../model/state';
import type { PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { samePhase } from '../selectors/life';
import { abilityWorks, actsTwice, hasAbility } from '../selectors/status';

export type SeatPair = [PlayerId, PlayerId];
export const MATRON_LIMIT = 3;

export function matronTurnsToday(state: GameState, actor: PlayerId) {
  return state.matronTurns.filter(
    (t) => samePhase(t.phase, state.phase) && (t.matronId === actor || t.matronId === null),
  );
}

/** Each use is one uninterrupted sequence. A second Barista use is a separate sequence. */
export function matronLimit(state: GameState, actor: PlayerId) {
  if (
    state.phase.kind !== 'day' ||
    state.result ||
    state.players[actor]?.characterId !== 'matron' ||
    !hasAbility(state, actor)
  )
    return 0;
  const turns = matronTurnsToday(state, actor);
  const legacy = turns.filter((t) => t.matronId === null).length;
  const used = turns.length - legacy + Math.ceil(legacy / MATRON_LIMIT);
  return used < (actsTwice(state, actor) ? 2 : 1) ? MATRON_LIMIT : 0;
}

/** Dead players still sit in the circle. Someone who left can't move. */
export function canMoveSeat(state: GameState, id: PlayerId) {
  return (
    state.seating.includes(id) && !state.deaths.some((d) => d.playerId === id && d.cause === 'left')
  );
}

/** A preview shows the requested seating even if the Matron is impaired. Only the
 * Storyteller's hold commits the actual outcome, with one Undo for the whole turn. */
export function matronPlan(state: GameState, matronId: PlayerId, pairs: SeatPair[]) {
  if (
    !pairs.length ||
    pairs.length > matronLimit(state, matronId) ||
    pairs.some(([a, b]) => a === b || !canMoveSeat(state, a) || !canMoveSeat(state, b))
  )
    return null;
  const event = {
    type: 'MatronChose' as const,
    matronId,
    pairs,
    worked: abilityWorks(state, matronId),
  };
  return { event, preview: applyEvent(state, { ...event, worked: true }) };
}
