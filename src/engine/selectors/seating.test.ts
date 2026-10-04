import { describe, expect, it } from 'vitest';
import { adjacentPairs, aliveNeighbours, neighbours, seatNumber } from './seating';

const seating = ['a', 'b', 'c', 'd', 'e'];

describe('seating', () => {
  it('numbers seats from 1, clockwise', () => {
    expect(seatNumber(seating, 'a')).toBe(1);
    expect(seatNumber(seating, 'e')).toBe(5);
  });

  it('neighbours wrap around the circle', () => {
    expect(neighbours(seating, 'a')).toEqual({ counterclockwise: 'e', clockwise: 'b' });
    expect(neighbours(seating, 'e')).toEqual({ counterclockwise: 'd', clockwise: 'a' });
  });

  it('alive neighbours skip dead players in each direction (Empath)', () => {
    const dead = new Set(['b', 'e', 'd']);
    expect(aliveNeighbours(seating, 'a', (id) => !dead.has(id))).toEqual({
      counterclockwise: 'c',
      clockwise: 'c',
    });
    const dead2 = new Set(['e']);
    expect(aliveNeighbours(seating, 'a', (id) => !dead2.has(id))).toEqual({
      counterclockwise: 'd',
      clockwise: 'b',
    });
  });

  it('alive neighbours are null when nobody else is alive', () => {
    expect(aliveNeighbours(seating, 'a', (id) => id === 'a')).toEqual({
      counterclockwise: null,
      clockwise: null,
    });
  });

  it('adjacent pairs include the wrap-around pair (Chef)', () => {
    expect(adjacentPairs(seating)).toEqual([
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'd'],
      ['d', 'e'],
      ['e', 'a'],
    ]);
  });
});
