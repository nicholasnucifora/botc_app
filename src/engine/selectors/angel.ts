import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { NightStep } from '../night/plan';
import { hasLeft } from '../day/nominations';
import { consequenceDue } from './consequences';
import { aliveCount } from './life';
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
  return angelCases(state).filter(
    ({ reminder: r }) => !r || consequenceDue(state, r.playerId, r, step),
  );
}
