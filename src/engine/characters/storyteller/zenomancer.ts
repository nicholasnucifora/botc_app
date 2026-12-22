import type { GameEvent } from '../../model/events';
import type { GameState, ZenomancerGoal } from '../../model/state';
import { hasLeft } from '../../day/nominations';
import { hasStorytellerCharacter } from '../../selectors/storyteller';

export function zenomancerInPlay(state: GameState) {
  return (
    state.phase.kind !== 'setup' &&
    !state.result &&
    !state.fiddler &&
    hasStorytellerCharacter(state, 'zenomancer')
  );
}

/** Dead players, Travellers and both teams are eligible. Leaving the table is different. */
export function canHaveGoal(state: GameState, playerId: string) {
  return zenomancerInPlay(state) && !!state.players[playerId] && !hasLeft(state, playerId);
}

export function goalFor(state: GameState, playerId: string) {
  return state.zenomancerGoals.find((g) => g.playerId === playerId);
}

export function currentGoals(state: GameState) {
  return state.zenomancerGoals.filter((g) => canHaveGoal(state, g.playerId));
}

/** Only the private grimoire uses the Goal reminder. */
export function goalMarker(state: GameState, playerId: string) {
  if (!canHaveGoal(state, playerId)) return null;
  const stage = goalFor(state, playerId)?.stage;
  return stage === 'achieved' ? 'True clue due' : stage === 'active' ? 'Goal' : null;
}

type GoalEvent = Extract<GameEvent, { type: `Zenomancer${string}` }>;

/** Only the Storyteller judges success. A reward is independent of every character's ability. */
export function updateGoals(state: GameState, event: GoalEvent): ZenomancerGoal[] | null {
  const { playerId } = event;
  if (!canHaveGoal(state, playerId)) return null;
  const previous = goalFor(state, playerId);
  const others = state.zenomancerGoals.filter((g) => g.playerId !== playerId);
  switch (event.type) {
    case 'ZenomancerGoalSet':
      if (
        !event.goal.trim() ||
        previous?.stage === 'achieved' ||
        (previous?.stage === 'active' && !event.given)
      )
        return null;
      return [
        ...others,
        { playerId, goal: event.goal.trim(), stage: event.given ? 'active' : 'draft' },
      ];
    case 'ZenomancerGoalAchieved':
      if (previous?.stage !== 'active') return null;
      return [...others, { ...previous, stage: 'achieved' }];
    case 'ZenomancerCluePrepared':
      if (previous?.stage !== 'achieved' || !event.clue.trim()) return null;
      return [...others, { ...previous, clue: event.clue.trim() }];
    case 'ZenomancerClueGiven':
      if (previous?.stage !== 'achieved' || (event.clue !== null && !event.clue.trim()))
        return null;
      return [...others, { ...previous, stage: 'rewarded', clue: event.clue?.trim() ?? null }];
    case 'ZenomancerGoalRemoved':
      return previous && (previous.stage === 'draft' || previous.stage === 'active')
        ? others
        : null;
  }
}
