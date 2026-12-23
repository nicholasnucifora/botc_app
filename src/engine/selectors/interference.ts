import { findCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { CompletedStep, GameState } from '../model/state';
import { characterOf, stepActor, stepCharacterId } from './players';
import { abilityOf, abilityWorks, impairment, vortoxAffects } from './status';

/** Reconstruct what happened at handback. A later change of token or sobriety must not rewrite it. */
export function interferenceAtStep(
  state: GameState,
  event: Extract<GameEvent, { type: 'NightStepCompleted' }>,
): CompletedStep['interference'] {
  const { stepId, result, wokePlayerId } = event;
  const clue = ['number', 'yesno', 'pair', 'players', 'character', 'oneOfTwo'].includes(
    result.kind,
  );
  if ((!clue && result.kind !== 'choice') || wokePlayerId === null) return;
  const actor = wokePlayerId ? state.players[wokePlayerId] : stepActor(state, stepId);
  if (!actor) return;
  const playerId = actor.id;
  if (clue && vortoxAffects(state, actor)) return { playerId, cause: 'vortox' };
  if (result.kind !== 'choice') return;
  const role = stepCharacterId(stepId);
  if (role === 'snakecharmer' && impairment(state, playerId)) {
    const target = state.players[result.playerIds[0] ?? ''];
    if (target && target !== actor && characterOf(target)?.team === 'demon')
      return { playerId, cause: 'snakecharmer' };
  }
  if (
    findCharacter(role)?.team === 'demon' &&
    result.playerIds.some((id) => {
      const p = state.players[id];
      return p?.alive && abilityOf(state, p) === 'soldier' && abilityWorks(state, id);
    })
  )
    return { playerId, cause: 'soldier' };
}
