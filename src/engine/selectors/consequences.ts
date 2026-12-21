import type { Consequence } from '../model/events';
import type { GameState } from '../model/state';
import type { NightStep } from '../night/plan';
import { hasLeft } from '../day/nominations';
import { executionOn } from './life';
import { hasStorytellerCharacter } from './storyteller';

export function canRecordSilence(state: GameState, playerId: string) {
  return (
    state.phase.kind !== 'setup' &&
    !state.result &&
    hasStorytellerCharacter(state, 'hellslibrarian') &&
    !!state.players[playerId] &&
    !hasLeft(state, playerId)
  );
}

export function consequenceDueRound(state: GameState, when: Consequence['when']) {
  const phase = state.phase;
  if (phase.kind === 'setup') return 0;
  if (phase.kind === 'night') return phase.night + Number(when === 'night');
  if (when === 'now' || (when === 'nominations' && !executionOn(state, phase.day)))
    return phase.day;
  return phase.day + 1;
}

type Step = Pick<NightStep, 'kind' | 'actorIds'>;

/** A private cue. At night keep it out of other players' turns. */
export function consequenceDue(
  state: GameState,
  playerId: string,
  r: Consequence & { due: number },
  step?: Step,
) {
  const phase = state.phase;
  if (state.result || phase.kind === 'setup') return false;
  if (phase.kind === 'day')
    return (
      phase.day >= r.due &&
      (r.when === 'now' || r.when === 'day' || (r.when === 'nominations' && state.nominationsOpen))
    );
  if (phase.night < r.due) return false;
  if (step?.kind === 'dawn') return r.when !== 'night';
  if (r.when === 'day' || r.when === 'nominations') return false;
  return step?.kind === 'dusk' || (step?.kind === 'character' && step.actorIds.includes(playerId));
}

export function librarianDue(state: GameState, step?: Step) {
  if (state.result || state.phase.kind === 'setup') return [];
  return state.librarianCases.filter(({ playerId, reminder }) =>
    reminder
      ? consequenceDue(state, playerId, reminder, step)
      : state.phase.kind === 'day' ||
        step?.kind === 'dusk' ||
        step?.kind === 'dawn' ||
        step?.actorIds.includes(playerId),
  );
}
