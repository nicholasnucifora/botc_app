import type { AngelReminder, GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { NightStep } from '../night/plan';
import { hasLeft } from '../day/nominations';
import { aliveCount, executionOn } from './life';
import { appearsAlive } from './players';
import { hasStorytellerCharacter } from './storyteller';

export function canProtect(state: GameState, id: string) {
  const p = state.players[id];
  return !!p && !hasLeft(state, id) && appearsAlive(p);
}

/** Only decide at dawn, once all night deaths and resurrections have resolved. */
export function angelAtDawn(state: GameState) {
  if (!hasStorytellerCharacter(state, 'angel') || state.phase.kind !== 'night') return 'keep';
  if (
    aliveCount(state, { travellers: false }) > 3 &&
    state.mastermind?.day !== state.phase.night - 1
  )
    return 'keep';
  return state.angelProtected.some((id) => canProtect(state, id)) ? 'announce' : 'quiet';
}

export function angelDawnEvents(state: GameState, night: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (angelAtDawn(state) !== 'keep')
    events.push({ type: 'StorytellerCharacterRemoved', characterId: 'angel' });
  events.push({ type: 'DawnReached', night });
  return events;
}

export function angelDueRound(state: GameState, when: AngelReminder['when']) {
  const phase = state.phase;
  if (phase.kind === 'setup') return 0;
  if (phase.kind === 'night') return phase.night + Number(when === 'night');
  if (when === 'now' || (when === 'nominations' && !executionOn(state, phase.day)))
    return phase.day;
  return phase.day + 1;
}

export function angelCases(state: GameState) {
  return state.deaths.flatMap(({ playerId, cause, angel }, deathIndex) =>
    angel === undefined ? [] : [{ victimId: playerId, deathIndex, cause, reminder: angel }],
  );
}
export type AngelCase = ReturnType<typeof angelCases>[number];

/** Give time-sensitive reminders before the phone goes to a player. Keep the full list in the grimoire. */
export function angelDue(state: GameState, step?: Pick<NightStep, 'kind' | 'actorIds'>) {
  const phase = state.phase;
  if (state.result || phase.kind === 'setup') return [];
  return angelCases(state).filter(({ reminder: r }) => {
    if (!r) return true;
    if (phase.kind === 'day') {
      return (
        phase.day >= r.due &&
        (r.when === 'now' ||
          r.when === 'day' ||
          (r.when === 'nominations' && state.nominationsOpen))
      );
    }
    if (phase.night < r.due) return false;
    if (step?.kind === 'dawn') return r.when !== 'night';
    if (r.when === 'day' || r.when === 'nominations') return false;
    return (
      step?.kind === 'dusk' || (step?.kind === 'character' && step.actorIds.includes(r.playerId))
    );
  });
}
