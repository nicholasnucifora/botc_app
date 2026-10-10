import type { GameState } from '../model/state';
import { alivePlayers } from '../selectors/life';
import { appearsAlive } from '../selectors/players';

/**
 * Votes needed to put a nominee "on the block" (about to be executed): at least half the living
 * players, rounded up. Travellers are living players too. After that, a later nominee needs more
 * votes to replace them; the same number is a tie, and nobody is executed.
 */
export function votesToPutOnBlock(state: GameState): number {
  // The Zombuul after its first death counts as dead.
  return Math.ceil(alivePlayers(state).filter(appearsAlive).length / 2);
}
