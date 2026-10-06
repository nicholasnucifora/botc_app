import type { GameState } from '../model/state';
import { aliveCount } from '../selectors/life';

/**
 * Votes needed to put a nominee "on the block" (about to be executed): at least half the living
 * players, rounded up. Travellers are living players too. After that, a later nominee needs more
 * votes to replace them; the same number is a tie, and nobody is executed.
 */
export function votesToPutOnBlock(state: GameState): number {
  return Math.ceil(aliveCount(state, { travellers: true }) / 2);
}
