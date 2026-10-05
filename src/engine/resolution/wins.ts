import type { GameResult, GameState } from '../model/state';
import type { PlayerId } from '../model/types';
import { aliveCount, executionOn } from '../selectors/life';
import { playerLabel, seatedPlayers } from '../selectors/players';
import { abilityWorks } from '../selectors/status';
import { isDemon } from './death';

/**
 * Win checks (rules §4.6). The app only ever announces a win: the Storyteller confirms it
 * before the game ends.
 */

/** Wins that follow from who's alive: checked after every death. */
export function detectWin(state: GameState): GameResult | null {
  if (state.result) return null;
  const players = seatedPlayers(state);
  const demons = players.filter(isDemon);
  // A game with no Demon (only possible mid-setup) has nothing to check.
  if (demons.length === 0) return null;
  if (!demons.some((p) => p.alive)) {
    return { winner: 'good', reason: 'The Demon is dead.' };
  }
  const alive = aliveCount(state, { travellers: false });
  if (alive <= 2) {
    return {
      winner: 'evil',
      reason: `Only ${alive} players are alive (Travellers don't count).`,
    };
  }
  return null;
}

/** "If you die by execution, your team loses." Pass the state before the execution. */
export function saintLoss(before: GameState, executedId: PlayerId): GameResult | null {
  const player = before.players[executedId];
  if (!player?.alive || player.characterId !== 'saint' || !abilityWorks(before, player.id)) {
    return null;
  }
  return { winner: 'evil', reason: `The Saint (${playerLabel(before, player.id)}) was executed.` };
}

/**
 * At dusk: good wins if exactly 3 players are alive (Travellers count), nobody was executed
 * today, and the Mayor is alive, sober and healthy.
 */
export function mayorWin(state: GameState, day: number): GameResult | null {
  if (state.result || executionOn(state, day)) return null;
  if (aliveCount(state, { travellers: true }) !== 3) return null;
  const mayor = seatedPlayers(state).find(
    (p) => p.alive && p.characterId === 'mayor' && abilityWorks(state, p.id),
  );
  if (!mayor) return null;
  return {
    winner: 'good',
    reason: `Only 3 players are alive, nobody was executed today, and ${playerLabel(state, mayor.id)} is the Mayor.`,
  };
}
