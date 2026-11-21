import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import {
  bagHasBluffs,
  bluffChoices,
  bluffsFromBag,
  preparedBagProblem,
  preparedBagStatus,
  type PreparedBagContents,
} from './preparedBags';

const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'virgin'];

const contents = (changes: Partial<PreparedBagContents> = {}): PreparedBagContents => ({
  playerCount: 7,
  characterIds: SEVEN,
  drunkBelieves: null,
  bluffs: [],
  ...changes,
});

describe('prepared bags', () => {
  it('is ready to save once the characters fit the player count', () => {
    expect(preparedBagProblem(TROUBLE_BREWING, contents())).toBeNull();
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: SEVEN.slice(1) }))).toMatch(
      /Choose 7 characters/,
    );
    // Two Minions for 7 players doesn't fit.
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ characterIds: ['imp', 'poisoner', 'spy', 'chef', 'empath', 'monk', 'slayer'] }),
      ),
    ).toMatch(/don't match/);
    // The Drunk needs its Townsfolk token.
    const withDrunk = ['imp', 'baron', 'drunk', 'saint', 'chef', 'empath', 'monk'];
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: withDrunk }))).toMatch(
      /instead of the Drunk/,
    );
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

describe("a prepared bag's Demon bluffs", () => {
  it('only with 7 or more players, as the Demon only learns them then', () => {
    expect(bagHasBluffs(6)).toBe(false);
    expect(bagHasBluffs(7)).toBe(true);
  });

  it('are optional, and any number up to 3 can be saved', () => {
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: [] }))).toBeNull();
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint'] }))).toBeNull();
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint', 'mayor', 'butler'] })),
    ).toBeNull();
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ bluffs: ['saint', 'mayor', 'butler', 'soldier'] }),
      ),
    ).toMatch(/up to 3/);
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint', 'saint'] }))).toMatch(
      /different/,
    );
  });

  it('are good characters on the script that are not in the bag', () => {
    const choices = bluffChoices(TROUBLE_BREWING, SEVEN);
    expect(choices).toContain('saint');
    expect(choices).not.toContain('chef'); // in the bag
    expect(choices).not.toContain('baron'); // evil
    for (const bad of ['chef', 'baron', 'clockmaker']) {
      expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: [bad] }))).toMatch(
        /good characters on this script/,
      );
    }
  });

  it("can't be saved for a game too small to have them", () => {
    const six = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'saint'];
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ playerCount: 6, characterIds: six })),
    ).toBeNull();
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ playerCount: 6, characterIds: six, bluffs: ['mayor'] }),
      ),
    ).toMatch(/no Demon bluffs with fewer than 7/);
  });

  it("go into the game with the bag, or leave the game's own if the bag has none", () => {
    // The bag's bluffs replace whatever the game had.
    expect(bluffsFromBag(['saint', 'mayor'], ['butler'], SEVEN)).toEqual(['saint', 'mayor']);
    // No bluffs in the bag: the game keeps its own, except any now in play.
    expect(bluffsFromBag([], ['butler', 'chef'], SEVEN)).toEqual(['butler']);
  });
});
