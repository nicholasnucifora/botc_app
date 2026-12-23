import type { GameState, Nomination } from '../model/state';
import { livingCounts } from '../selectors/life';
import { workingVoudon, type Block } from './nominations';

/**
 * Votes needed to put a nominee "on the block" (about to be executed): at least half the living
 * players, rounded up. Travellers are living players too. After that, a later nominee needs more
 * votes to replace them; the same number is a tie, and nobody is executed.
 */
export function votesToPutOnBlock(state: GameState, round?: Nomination['round']): number {
  if (round) return round.voudonId ? 1 : halfLiving(round.alive);
  return workingVoudon(state) ? 1 : halfLiving(livingCounts(state, 'vote').alive);
}

export function changedDuringVote(state: GameState, nomination: Nomination) {
  const r = nomination.round;
  if (!r) return null;
  if (state.seating.some((id) => !r.voters.some((v) => v.id === id))) return 'arrival';
  if (
    r.voters.some((v) => !state.seating.includes(v.id)) ||
    r.alive !== livingCounts(state, 'vote').alive ||
    r.voudonId !== (workingVoudon(state)?.id ?? null)
  )
    return 'changed';
  return null;
}

function halfLiving(alive: number): number {
  return Math.ceil(alive / 2);
}

/** No target to announce under the Voudon. After exile even a tie needs half the living. */
export function voteTargets(state: GameState, block: Block | null, nomination?: Nomination) {
  const round = nomination?.round;
  if (round ? round.voudonId : workingVoudon(state)) return null;
  const { alive, travellers } = round ?? livingCounts(state, 'vote');
  const minimum = halfLiving(alive);
  return {
    alive,
    travellers,
    needed: block ? Math.max(minimum, block.votes + 1) : minimum,
    tie: block && block.votes >= minimum ? block.votes : null,
  };
}
