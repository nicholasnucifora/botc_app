import { describe, expect, it } from 'vitest';
import { getScript, TROUBLE_BREWING } from '../../data/scripts';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import { bagEvents } from './bag';
import {
  bagHasBluffs,
  bluffChoices,
  bluffsFromBag,
  emptyBagEvents,
  preparedBagEvents,
  preparedBagProblem,
  preparedBagStatus,
  randomExtras,
  redHerringChoices,
  redHerringPlayers,
  pickRedHerring,
  randomReadyBag,
  type PreparedBagContents,
} from './preparedBags';

const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'virgin'];

it('random red herrings cover every good token in the bag, then use actual alignment on the circle', () => {
  const options = redHerringChoices([
    'imp',
    'chef',
    'recluse',
    'spy',
    'fortuneteller',
    'drunk',
    'judge',
  ]);
  expect(options).toEqual(['chef', 'recluse', 'fortuneteller', 'drunk']);
  expect(options.map((_, i) => pickRedHerring(options, () => (i + 0.5) / options.length))).toEqual(
    options,
  );
  expect(pickRedHerring([])).toBeNull();
  const state = buildGame(
    [
      ['Bea', 'fortuneteller'],
      ['Cal', 'recluse'],
      ['Dax', 'judge', 'good'],
      ['Ed', 'spy'],
      ['Fay', 'imp'],
    ],
    [
      { type: 'AlignmentChanged', playerId: 'cal', alignment: 'evil', cause: 'mezepheles' },
      { type: 'AlignmentChanged', playerId: 'ed', alignment: 'good', cause: 'snakecharmer' },
    ],
  );
  expect(redHerringPlayers(state)).toEqual(['bea', 'dax', 'ed']);
});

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

/** The same "random" numbers every time, but different ones for each seed. */
function seeded(seed: number): () => number {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

describe('what goes with a random bag', () => {
  const WITH_FT = ['imp', 'poisoner', 'fortuneteller', 'empath', 'monk', 'slayer', 'virgin'];
  const tb = (changes: Partial<PreparedBagContents> = {}) => contents(changes);

  it('makes a bag that can be used as it is, every time', () => {
    for (const scriptId of ['trouble-brewing', 'sects-and-violets', 'bad-moon-rising']) {
      const script = getScript(scriptId);
      for (let seed = 1; seed <= 60; seed++) {
        const random = seeded(seed * 7919);
        const playerCount = 5 + (seed % 11);
        const result = randomReadyBag(script, playerCount, { random });
        if ('problem' in result) throw new Error(result.problem);
        const { extras } = result;
        const { characterIds, drunkBelieves } = result.bag;
        const bag = { playerCount, characterIds, drunkBelieves, storytellerCharacters: [] };
        expect(preparedBagProblem(script, { ...bag, ...extras })).toBeNull();
        expect(extras.bluffs).toHaveLength(playerCount >= 7 ? 3 : 0);
        // Two players could end up claiming it.
        expect(extras.bluffs).not.toContain(drunkBelieves);
      }
    }
  });

  it('keeps what was chosen by hand, however many times it is pressed', () => {
    let now = { bluffs: ['saint'], redHerring: 'empath' } as Pick<
      PreparedBagContents,
      'bluffs' | 'redHerring'
    >;
    let picked: typeof now | undefined;
    const others = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const result = randomExtras(TROUBLE_BREWING, tb({ characterIds: WITH_FT }), {
        now,
        ...(picked && { picked }),
        random: seeded(seed * 104729),
      });
      ({ extras: now, picked } = result);
      expect(now.bluffs).toContain('saint');
      expect(now.bluffs).toHaveLength(3);
      expect(now.redHerring).toBe('empath');
      for (const id of now.bluffs) if (id !== 'saint') others.add(id);
    }
    // The other two weren't chosen by hand, so they're picked again each time.
    expect(others.size).toBeGreaterThan(2);
  });

  it('keeps bluffs chosen by hand out of the bag', () => {
    const now = { bluffs: ['empath', 'slayer', 'virgin'], redHerring: null };
    for (let seed = 1; seed <= 40; seed++) {
      const result = randomReadyBag(TROUBLE_BREWING, 12, { now, random: seeded(seed * 6271) });
      if ('problem' in result) throw new Error(result.problem);
      expect(result.extras.bluffs).toEqual(now.bluffs);
      // Nor does the Drunk think they're one.
      expect(now.bluffs).not.toContain(result.bag.drunkBelieves);
    }
  });

  it('uses one after all if there is nothing else', () => {
    // 4 Outsiders with the Baron at 15 players: every one on the script.
    const result = randomReadyBag(TROUBLE_BREWING, 15, {
      keep: ['baron'],
      now: { bluffs: ['saint', 'recluse', 'chef'], redHerring: null },
      random: seeded(4242),
    });
    if ('problem' in result) throw new Error(result.problem);
    expect(result.bag.characterIds).toContain('saint');
    expect(result.bag.characterIds).not.toContain('chef');
    expect(result.extras.bluffs).toContain('chef');
    expect(result.extras.bluffs).not.toContain('saint');
    expect(result.extras.bluffs).toHaveLength(3);
  });

  it('picks its own red herring again each time', () => {
    let now: Pick<PreparedBagContents, 'bluffs' | 'redHerring'> | undefined;
    let picked: typeof now;
    const herrings = new Set<string | null>();
    for (let seed = 1; seed <= 20; seed++) {
      const result = randomExtras(TROUBLE_BREWING, tb({ characterIds: WITH_FT }), {
        ...(now && { now }),
        ...(picked && { picked }),
        random: seeded(seed * 7907),
      });
      ({ extras: now, picked } = result);
      herrings.add(now.redHerring);
    }
    expect(herrings.size).toBeGreaterThan(2);
    for (const id of herrings) expect(WITH_FT.slice(2)).toContain(id);
  });

  it("drops a choice that doesn't fit the new bag", () => {
    const { extras } = randomExtras(TROUBLE_BREWING, tb(), {
      // The Chef is in this bag, and there's no Fortune Teller.
      now: { bluffs: ['chef', 'saint'], redHerring: 'empath' },
    });
    expect(extras.bluffs).toContain('saint');
    expect(extras.bluffs).not.toContain('chef');
    expect(extras.redHerring).toBeNull();
  });

  it('leaves the red herring to be chosen when only the Drunk thinks they are the Fortune Teller', () => {
    const drunk = ['imp', 'baron', 'drunk', 'saint', 'empath', 'monk', 'slayer'];
    const bag = tb({ characterIds: drunk, drunkBelieves: 'fortuneteller' });
    expect(randomExtras(TROUBLE_BREWING, bag).extras.redHerring).toBeNull();
    const now = { bluffs: [], redHerring: 'monk' };
    expect(randomExtras(TROUBLE_BREWING, bag, { now }).extras.redHerring).toBe('monk');
  });
});

describe('putting a prepared bag in a game', () => {
  const NAMES = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus'];
  const EMPTY: SeatSpec[] = NAMES.map((name) => [name, '']);
  const start: GameEvent[] = [{ type: 'BagChosen', characterIds: [], drunkBelieves: null }];
  const bag = (id: string, changes: Partial<PreparedBagContents> = {}) => ({
    ...contents(changes),
    id,
    preparedBy: 'josh',
  });
  const by = { preparedByName: 'Josh' };
  const OTHER = ['imp', 'spy', 'fortuneteller', 'mayor', 'monk', 'soldier', 'ravenkeeper'];
  const first = bag('a', { storytellerCharacters: ['toymaker', 'buddhist'] });
  const second = bag('b', {
    characterIds: OTHER,
    storytellerCharacters: ['buddhist'],
    bluffs: ['saint', 'chef', 'empath'],
    redHerring: 'monk',
  });

  it('brings everything it holds, ready for night 1', () => {
    const game = buildGame(EMPTY, start);
    const state = apply(game, ...preparedBagEvents(game, second, by));
    expect([...state.bag!.characterIds].sort()).toEqual([...OTHER].sort());
    expect(state.bluffs).toEqual(['saint', 'chef', 'empath']);
    expect(state.redHerringRole).toBe('monk');
    expect(state.storytellerCharacters).toEqual(['buddhist']);
    expect(state.preparedBagId).toBe('b');
    expect(state.preparedBagBy).toEqual({ rosterId: 'josh', name: 'Josh' });
  });

  it('keeps the Travellers already chosen', () => {
    const game = buildGame(
      [...EMPTY, ['Hal', '']],
      [{ type: 'BagChosen', characterIds: ['scapegoat'], drunkBelieves: null }],
    );
    const state = apply(game, ...preparedBagEvents(game, first, by));
    expect([...state.bag!.characterIds].sort()).toEqual([...SEVEN, 'scapegoat'].sort());
  });

  it("is still that bag when only a Traveller comes or goes, as they aren't part of one", () => {
    const game = buildGame([...EMPTY, ['Hal', '']], start);
    const using = apply(game, ...preparedBagEvents(game, second, by));
    const change = (state: GameState, characterIds: string[]) =>
      apply(state, ...bagEvents(state, { ...state.bag!, characterIds }));
    const joined = change(using, [...using.bag!.characterIds, 'scapegoat']);
    expect(joined.preparedBagId).toBe('b');
    expect(joined.preparedBagBy).toEqual({ rosterId: 'josh', name: 'Josh' });
    const left = change(joined, using.bag!.characterIds);
    expect(left.preparedBagId).toBe('b');
    // But not once one of its own characters changes.
    const changed = change(joined, [...joined.bag!.characterIds.slice(1), 'chef']);
    expect(changed.preparedBagId).toBeNull();
    expect(changed.preparedBagBy).toBeNull();
  });

  it('swapping it for another takes out what the first one brought', () => {
    const game = buildGame(EMPTY, start);
    const once = apply(game, ...preparedBagEvents(game, second, by));
    const state = apply(once, ...preparedBagEvents(once, first, { ...by, replacing: second }));
    expect([...state.bag!.characterIds].sort()).toEqual([...SEVEN].sort());
    expect(state.bluffs).toEqual(['saint', 'mayor', 'butler']);
    expect(state.redHerringRole).toBeNull();
    expect(state.storytellerCharacters).toEqual(['buddhist', 'toymaker']);
    const back = apply(state, ...preparedBagEvents(state, second, { ...by, replacing: first }));
    expect(back.storytellerCharacters).toEqual(['buddhist']);
    expect(back.preparedBagId).toBe('b');
  });

  it('a Fabled already in the game stays when a bag without it goes in', () => {
    const game = buildGame(EMPTY, [
      ...start,
      { type: 'StorytellerCharacterAdded', characterId: 'sentinel' },
    ]);
    const state = apply(game, ...preparedBagEvents(game, second, by));
    expect(state.storytellerCharacters).toEqual(['sentinel', 'buddhist']);
  });

  it('deciding against it starts the characters again, with nothing of it left', () => {
    const game = buildGame(
      [...EMPTY, ['Hal', '']],
      [
        { type: 'BagChosen', characterIds: ['scapegoat'], drunkBelieves: null },
        { type: 'StorytellerCharacterAdded', characterId: 'sentinel' },
      ],
    );
    const using = apply(game, ...preparedBagEvents(game, second, by));
    const state = apply(using, ...emptyBagEvents(using, second));
    expect(state.bag!.characterIds).toEqual(['scapegoat']);
    expect(state.bluffs).toEqual([]);
    expect(state.redHerringRole).toBeNull();
    expect(state.storytellerCharacters).toEqual(['sentinel']);
    expect(state.preparedBagId).toBeNull();
  });
});
