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
  storytellerCharacters: [],
  bluffs: ['saint', 'mayor', 'butler'],
  redHerring: null,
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
  it('only when the Demon will learn them: 7 or more players, or the Toymaker, and never with Tor', () => {
    expect(bagHasBluffs(6, [])).toBe(false);
    expect(bagHasBluffs(7, [])).toBe(true);
    expect(bagHasBluffs(5, ['toymaker'])).toBe(true);
    expect(bagHasBluffs(9, ['tor'])).toBe(false);
    expect(bagHasBluffs(5, ['toymaker', 'tor'])).toBe(false);
  });

  it('are needed whenever the Demon will learn them: all 3', () => {
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: [] }))).toMatch(
      /Choose the Demon's 3 bluffs \(0 so far\)/,
    );
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint'] }))).toMatch(
      /1 so far/,
    );
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint', 'mayor', 'butler'] })),
    ).toBeNull();
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ bluffs: ['saint', 'mayor', 'butler', 'soldier'] }),
      ),
    ).toMatch(/up to 3/);
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint', 'saint', 'mayor'] })),
    ).toMatch(/different/);
  });

  it('are good characters on the script that are not in the bag', () => {
    const choices = bluffChoices(TROUBLE_BREWING, SEVEN);
    expect(choices).toContain('saint');
    expect(choices).not.toContain('chef'); // in the bag
    expect(choices).not.toContain('baron'); // evil
    for (const bad of ['chef', 'baron', 'clockmaker']) {
      expect(
        preparedBagProblem(TROUBLE_BREWING, contents({ bluffs: ['saint', 'mayor', bad] })),
      ).toMatch(/good characters on this script/);
    }
  });

  it("can't be saved for a game too small to have them", () => {
    const six = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'saint'];
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ playerCount: 6, characterIds: six, bluffs: [] }),
      ),
    ).toBeNull();
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ playerCount: 6, characterIds: six, bluffs: ['mayor'] }),
      ),
    ).toMatch(/No Demon bluffs with fewer than 7/);
  });

  it("go into the game with the bag, or leave the game's own if the bag has none", () => {
    // The bag's bluffs replace whatever the game had.
    expect(bluffsFromBag(['saint', 'mayor'], ['butler'], SEVEN)).toEqual(['saint', 'mayor']);
    // No bluffs in the bag: the game keeps its own, except any now in play.
    expect(bluffsFromBag([], ['butler', 'chef'], SEVEN)).toEqual(['butler']);
  });
});

describe("a prepared bag's red herring", () => {
  const WITH_FT = ['imp', 'poisoner', 'fortuneteller', 'empath', 'monk', 'slayer', 'virgin'];

  it('is needed with a Fortune Teller: a good character in the bag', () => {
    expect(preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: WITH_FT }))).toMatch(
      /red herring/,
    );
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: WITH_FT, redHerring: 'monk' })),
    ).toBeNull();
    // Not an evil one, nor one that isn't in the bag.
    for (const bad of ['poisoner', 'chef']) {
      expect(
        preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: WITH_FT, redHerring: bad })),
      ).toMatch(/good character in the bag/);
    }
  });

  it('is optional when only a Drunk thinks they are the Fortune Teller', () => {
    // 8 players: 5 Townsfolk, the Drunk, a Minion and the Demon.
    const drunk = ['imp', 'poisoner', 'drunk', 'empath', 'monk', 'slayer', 'virgin', 'chef'];
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ playerCount: 8, characterIds: drunk, drunkBelieves: 'fortuneteller' }),
      ),
    ).toBeNull();
  });
});

describe("a prepared bag's Fabled and Loric", () => {
  const SIX = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'saint'];

  it('with the Toymaker, a small game can have bluffs', () => {
    const small = { playerCount: 6, characterIds: SIX, bluffs: ['mayor', 'butler', 'virgin'] };
    expect(preparedBagProblem(TROUBLE_BREWING, contents(small))).toMatch(/unless the Toymaker/);
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ ...small, storytellerCharacters: ['toymaker'] }),
      ),
    ).toBeNull();
  });

  it('with Tor, nobody gets bluffs', () => {
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ storytellerCharacters: ['tor'], bluffs: ['mayor'] }),
      ),
    ).toMatch(/with Tor/);
  });

  it('count when checking the bag (the Sentinel allows an Outsider more or less)', () => {
    const oneMoreOutsider = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'saint'];
    const bluffs = ['mayor', 'butler', 'virgin'];
    expect(
      preparedBagProblem(TROUBLE_BREWING, contents({ characterIds: oneMoreOutsider, bluffs })),
    ).toMatch(/don't match/);
    expect(
      preparedBagProblem(
        TROUBLE_BREWING,
        contents({ characterIds: oneMoreOutsider, storytellerCharacters: ['sentinel'], bluffs }),
      ),
    ).toBeNull();
  });

  it('are only Fabled and Loric, each once', () => {
    for (const bad of [['chef'], ['toymaker', 'toymaker']]) {
      expect(preparedBagProblem(TROUBLE_BREWING, contents({ storytellerCharacters: bad }))).toMatch(
        /each be in once/,
      );
    }
  });
});
