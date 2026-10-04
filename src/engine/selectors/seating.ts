import type { PlayerId } from '../model/types';

/**
 * Seating helpers. `seating` is player ids clockwise from seat 1 (top of the circle); the
 * circle wraps, so the last seat neighbours the first.
 */

/** 1-based seat number as shown to the Storyteller. */
export function seatNumber(seating: readonly PlayerId[], playerId: PlayerId): number {
  const index = seating.indexOf(playerId);
  if (index === -1) throw new Error(`Player ${playerId} is not seated`);
  return index + 1;
}

export interface Neighbours {
  counterclockwise: PlayerId;
  clockwise: PlayerId;
}

/** The players directly either side, alive or dead (the rules' definition of "neighbour"). */
export function neighbours(seating: readonly PlayerId[], playerId: PlayerId): Neighbours {
  const n = seating.length;
  if (n < 2) throw new Error('Need at least 2 seated players for neighbours');
  const i = seatNumber(seating, playerId) - 1;
  return {
    counterclockwise: seating[(i - 1 + n) % n]!,
    clockwise: seating[(i + 1) % n]!,
  };
}

/**
 * The nearest alive player in each direction, skipping dead players (as the Empath does).
 * Null when nobody else is alive. If exactly one other player is alive, they are both
 * neighbours; callers decide how to count that.
 */
export function aliveNeighbours(
  seating: readonly PlayerId[],
  playerId: PlayerId,
  isAlive: (id: PlayerId) => boolean,
): { counterclockwise: PlayerId | null; clockwise: PlayerId | null } {
  const n = seating.length;
  const i = seatNumber(seating, playerId) - 1;
  const find = (step: 1 | -1): PlayerId | null => {
    for (let k = 1; k < n; k++) {
      const id = seating[(i + step * k + n) % n]!;
      if (isAlive(id)) return id;
    }
    return null;
  };
  return { counterclockwise: find(-1), clockwise: find(1) };
}

/** Every pair of players sitting next to each other, going round the circle once. */
export function adjacentPairs(seating: readonly PlayerId[]): Array<[PlayerId, PlayerId]> {
  const n = seating.length;
  if (n < 2) return [];
  if (n === 2) return [[seating[0]!, seating[1]!]];
  return seating.map((id, i) => [id, seating[(i + 1) % n]!]);
}
