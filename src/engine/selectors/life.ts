import type { Death, Execution, GameState, Phase, PlayerState } from '../model/state';
import { isTraveller, seatedPlayers } from './players';

/** Living players in seat order. */
export function alivePlayers(state: GameState): PlayerState[] {
  return seatedPlayers(state).filter((p) => p.alive);
}

/**
 * How many players are alive. Travellers count for some rules (the Mayor) but not others (the
 * Scarlet Woman, evil's "2 alive" win), so callers say which.
 */
export function aliveCount(state: GameState, { travellers }: { travellers: boolean }): number {
  return alivePlayers(state).filter((p) => travellers || !isTraveller(p)).length;
}

export function samePhase(a: Phase, b: Phase): boolean {
  if (a.kind === 'setup' || b.kind === 'setup') return a.kind === b.kind;
  if (a.kind === 'night' && b.kind === 'night') return a.night === b.night;
  if (a.kind === 'day' && b.kind === 'day') return a.day === b.day;
  return false;
}

/** Deaths during a particular night or day, e.g. to announce at dawn. */
export function deathsDuring(state: GameState, phase: Phase): Death[] {
  return state.deaths.filter((d) => samePhase(d.phase, phase));
}

/** That day's execution, if there was one. */
export function executionOn(state: GameState, day: number): Execution | undefined {
  return state.executions.find((e) => e.day === day);
}
