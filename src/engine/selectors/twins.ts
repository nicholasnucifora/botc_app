import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { alignmentOf } from './players';
import { abilityOf, abilityWorks, hasAbility } from './status';

export function twinPartner(state: GameState, ownerId: PlayerId) {
  const pair = state.twinPairs.find((p) => p.ownerId === ownerId);
  return pair ? state.players[pair.partnerId] : undefined;
}

/** A retained ability can still punish an execution. Only two living Twins block good. */
export function workingTwins(state: GameState) {
  const pairs: { evilTwin: PlayerState; twin: PlayerState }[] = [];
  for (const { ownerId, partnerId } of state.twinPairs) {
    const evilTwin = state.players[ownerId],
      twin = state.players[partnerId];
    if (
      evilTwin &&
      twin &&
      alignmentOf(evilTwin) !== alignmentOf(twin) &&
      abilityOf(state, evilTwin) === 'eviltwin' &&
      hasAbility(state, ownerId) &&
      abilityWorks(state, ownerId)
    )
      pairs.push({ evilTwin, twin });
  }
  return pairs;
}

export function blockingTwins(state: GameState) {
  return workingTwins(state).filter((p) => p.evilTwin.alive && p.twin.alive);
}
