import type { GameState } from '../model/state';
import { livingCounts } from '../selectors/life';
import { workingVoudon, type Block } from './nominations';

/**
 * Votes needed to put a nominee "on the block" (about to be executed): at least half the living
 * players, rounded up. Travellers are living players too. After that, a later nominee needs more
 * votes to replace them; the same number is a tie, and nobody is executed.
 */
export function votesToPutOnBlock(state: GameState): number {
  // With the Voudon any positive total qualifies. Record this at the time of the vote.
  return workingVoudon(state) ? 1 : halfLiving(livingCounts(state, 'vote').alive);
}

function halfLiving(alive: number): number {
  return Math.ceil(alive / 2);
}

/** No target to announce under the Voudon. After exile even a tie needs half the living. */
export function voteTargets(state: GameState, block: Block | null) {
  if (workingVoudon(state)) return null;
  const { alive, travellers } = livingCounts(state, 'vote');
  const minimum = halfLiving(alive);
  return {
    alive,
    travellers,
    needed: block ? Math.max(minimum, block.votes + 1) : minimum,
    tie: block && block.votes >= minimum ? block.votes : null,
  };
}
