import { describe, expect, it } from 'vitest';
import { buildGame, type SeatSpec } from '../testing/builders';
import { votesToPutOnBlock } from './votes';

const seats = (n: number): SeatSpec[] =>
  Array.from({ length: n }, (_, i): SeatSpec => [`P${i}`, i === 0 ? 'imp' : 'chef']);

describe('votes to put someone on the block', () => {
  it('is half the living players, rounded up', () => {
    expect(votesToPutOnBlock(buildGame(seats(8)))).toBe(4);
    expect(votesToPutOnBlock(buildGame(seats(9)))).toBe(5);
  });

  it('counts only living players, Travellers included', () => {
    const state = buildGame(
      [...seats(8), ['Tom', 'gunslinger', 'evil']],
      [{ type: 'PlayerDied', playerId: 'p1', cause: 'other' }],
    );
    // 9 seated, 1 dead: 8 alive.
    expect(votesToPutOnBlock(state)).toBe(4);
  });
});
