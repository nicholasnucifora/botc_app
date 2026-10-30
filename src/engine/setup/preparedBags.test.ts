import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { preparedBagProblem, preparedBagStatus } from './preparedBags';

const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'virgin'];

describe('prepared bags', () => {
  it('is ready to save once the characters fit the player count', () => {
    expect(
      preparedBagProblem(TROUBLE_BREWING, {
        playerCount: 7,
        characterIds: SEVEN,
        drunkBelieves: null,
      }),
    ).toBeNull();
    expect(
      preparedBagProblem(TROUBLE_BREWING, {
        playerCount: 7,
        characterIds: SEVEN.slice(1),
        drunkBelieves: null,
      }),
    ).toMatch(/Choose 7 characters/);
    // Two Minions for 7 players doesn't fit.
    expect(
      preparedBagProblem(TROUBLE_BREWING, {
        playerCount: 7,
        characterIds: ['imp', 'poisoner', 'spy', 'chef', 'empath', 'monk', 'slayer'],
        drunkBelieves: null,
      }),
    ).toMatch(/don't match/);
    // The Drunk needs its Townsfolk token.
    const withDrunk = ['imp', 'baron', 'drunk', 'saint', 'chef', 'empath', 'monk'];
    expect(
      preparedBagProblem(TROUBLE_BREWING, {
        playerCount: 7,
        characterIds: withDrunk,
        drunkBelieves: null,
      }),
    ).toMatch(/instead of the Drunk/);
  });

  it('is used up when its game is over, and free again if the game changed or went', () => {
    const bag = { characterIds: SEVEN };
    expect(preparedBagStatus(bag, { characterIds: [...SEVEN].reverse(), finished: true })).toBe(
      'used-up',
    );
    expect(preparedBagStatus(bag, { characterIds: SEVEN, finished: false })).toBe('in-use');
    expect(
      preparedBagStatus(bag, { characterIds: ['imp', ...SEVEN.slice(2), 'spy'], finished: true }),
    ).toBe('free');
    expect(preparedBagStatus(bag, undefined)).toBe('free');
  });
});
