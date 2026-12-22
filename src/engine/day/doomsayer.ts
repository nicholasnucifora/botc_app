import type { GameState } from '../model/state';
import type { Alignment, PlayerId } from '../model/types';
import { appearsAlive, seatedPlayers } from '../selectors/players';
import { possibleAlignments } from '../selectors/registration';
import { hasStorytellerCharacter } from '../selectors/storyteller';

/** Count living Travellers, but not a Zombuul registering as dead. */
export function doomsayerCallers(state: GameState) {
  if (state.phase.kind !== 'day' || state.result || !hasStorytellerCharacter(state, 'doomsayer'))
    return [];
  return eligibleCallers(state);
}

/** Also used before offering to introduce the Doomsayer, including at night. */
export function eligibleCallers(state: GameState) {
  const living = seatedPlayers(state).filter(appearsAlive);
  if (living.length < 4) return [];
  return living.filter((p) => !state.doomsayerCalls.some((c) => c.callerId === p.id));
}

/** A player can die on their own call or after spending theirs earlier. */
export function doomsayerTargets(state: GameState, callerId: PlayerId, side: Alignment) {
  const caller = doomsayerCallers(state).find((p) => p.id === callerId);
  if (!caller || !possibleAlignments(state, caller).includes(side)) return [];
  return seatedPlayers(state).filter(
    (p) => appearsAlive(p) && possibleAlignments(state, p).includes(side),
  );
}
