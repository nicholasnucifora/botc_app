import { findCharacter } from '../../../data/characters';
import type { GameState, PlayerState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { seatedPlayers } from '../../selectors/players';
import { nightBehaviour } from '../registry';

/** Who woke for a night step with their own ability: e.g. "dreamer-philosopher" → the Philosopher. */
export function stepActor(state: GameState, stepId: string): PlayerState | undefined {
  const gained = /-(philosopher|apprentice)$/.exec(stepId);
  const characterId = stepId.replace(/-(philosopher|apprentice)$/, '');
  return seatedPlayers(state).find((p) =>
    gained
      ? p.gainedAbility === characterId && p.characterId === gained[1]
      : characterId === 'lunatic'
        ? p.characterId === 'lunatic'
        : p.believedCharacterId === characterId,
  );
}

/**
 * Players who woke tonight because of their own ability (Chambermaid): their step was run.
 * Being woken by someone else's ability (the Barber's Demon, "You are", "Chosen by…"), Minion
 * and Demon info, steps where nobody wakes (the Gossip's, the Barista's) and steps you skipped
 * don't count. Drunk players who woke do, and so does a Philosopher or Apprentice who woke to
 * gain an ability.
 */
export function wokeTonight(state: GameState, night: number): Set<PlayerId> {
  const woke = new Set<PlayerId>();
  for (const step of state.completedSteps) {
    if (step.night !== night || step.result.kind === 'done') continue;
    if (step.stepId === 'barber') continue;
    const characterId = step.stepId.replace(/-(philosopher|apprentice)$/, '');
    if (!findCharacter(characterId)) continue;
    if (nightBehaviour(characterId, night)?.kind === 'decide') continue;
    const actor = stepActor(state, step.stepId);
    if (actor) woke.add(actor.id);
  }
  return woke;
}
