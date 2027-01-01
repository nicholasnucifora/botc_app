import { findCharacter } from '../../../data/characters';
import type { GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { stepActor, stepCharacterId } from '../../selectors/players';
import { nightBehaviour } from '../registry';

/**
 * Players who woke tonight because of their own ability (Chambermaid): their step was run.
 * Being woken by someone else's ability (the Barber's Demon, "You are", "Chosen by…"), Minion
 * and Demon info, steps where nobody wakes (the Gossip's, the Barista's) and steps you skipped
 * don't count. Drunk players who woke do, and so does a Philosopher or Apprentice who woke to
 * gain an ability.
 */
export function wokeTonight(state: GameState, night: number): Set<PlayerId> {
  const woke = new Set<PlayerId>();
  for (const turn of state.goonWakes) if (turn.night === night) woke.add(turn.playerId);
  for (const step of state.completedSteps) {
    if (step.night !== night) continue;
    if (step.wokePlayerId !== undefined) {
      if (step.wokePlayerId) woke.add(step.wokePlayerId);
      continue;
    }
    // Older games didn't distinguish a card shown from a skipped step.
    if (step.result.kind === 'done') continue;
    if (step.stepId === 'barber') continue;
    const characterId = stepCharacterId(step.stepId);
    if (!findCharacter(characterId)) continue;
    if (nightBehaviour(characterId, night)?.kind === 'decide') continue;
    const actor = stepActor(state, step.stepId);
    if (actor) woke.add(actor.id);
  }
  return woke;
}
