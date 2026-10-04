import { describe, expect, it } from 'vitest';
import { baseTeamCounts, expectedTeamCounts } from './counts';

describe('setup counts', () => {
  it.each([
    [5, 3, 0, 1, 1],
    [6, 3, 1, 1, 1],
    [7, 5, 0, 1, 1],
    [8, 5, 1, 1, 1],
    [9, 5, 2, 1, 1],
    [10, 7, 0, 2, 1],
    [11, 7, 1, 2, 1],
    [12, 7, 2, 2, 1],
    [13, 9, 0, 3, 1],
    [14, 9, 1, 3, 1],
    [15, 9, 2, 3, 1],
  ])('%i players → %i/%i/%i/%i', (players, townsfolk, outsider, minion, demon) => {
    expect(baseTeamCounts(players)).toEqual({ townsfolk, outsider, minion, demon });
  });

  it('every row adds up to the player count', () => {
    for (let n = 5; n <= 15; n++) {
      const c = baseTeamCounts(n);
      expect(c.townsfolk + c.outsider + c.minion + c.demon).toBe(n);
    }
  });

  it('rejects player counts outside 5–15', () => {
    expect(() => baseTeamCounts(4)).toThrow(RangeError);
    expect(() => baseTeamCounts(16)).toThrow(RangeError);
  });

  it('Baron swaps 2 Townsfolk for 2 Outsiders', () => {
    expect(expectedTeamCounts(7, ['baron', 'imp'])).toEqual({
      townsfolk: 3,
      outsider: 2,
      minion: 1,
      demon: 1,
    });
    expect(expectedTeamCounts(5, ['baron'])).toEqual({
      townsfolk: 1,
      outsider: 2,
      minion: 1,
      demon: 1,
    });
  });

  it('characters without setup abilities change nothing', () => {
    expect(expectedTeamCounts(8, ['washerwoman', 'imp', 'poisoner'])).toEqual(baseTeamCounts(8));
  });
});
