import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import type { GameEvent } from '../model/events';
import type { Bag, GameState } from '../model/state';
import { applyEvent, replay } from '../reducer';
import { seatedPlayers } from '../selectors/players';
import { bagEvents, randomBag } from './bag';
import { seatEventsFor } from './randomDeal';
import { validateSetup } from './validate';

function seated(count: number): GameState {
  let n = 0;
  const people = Array.from({ length: count }, (_, i) => ({ name: `P${i}`, rosterId: `r${i}` }));
  return replay([
    { type: 'GameCreated', gameId: 'g', scriptId: 'trouble-brewing' },
    ...seatEventsFor(people, () => `p${++n}`),
  ]);
}

const apply = (state: GameState, events: GameEvent[]) => events.reduce(applyEvent, state);
const withBag = (state: GameState, bag: Bag) => apply(state, bagEvents(state, bag));
const bagIssues = (state: GameState) =>
  validateSetup(state, TROUBLE_BREWING)
    .filter((i) => i.section === 'bag' && i.topic !== 'bluffs' && i.topic !== 'fortuneteller')
    .map((i) => i.message);

const SEVEN: Bag = {
  characterIds: ['imp', 'poisoner', 'washerwoman', 'chef', 'empath', 'monk', 'slayer'],
  drunkBelieves: null,
  pinned: [],
};

describe('seating everyone playing tonight', () => {
  it('seats every person once, in some order, with no roles yet', () => {
    const state = seated(9);
    expect(state.seats).toHaveLength(9);
    expect(state.seats.includes(null)).toBe(false);
    expect(new Set(seatedPlayers(state).map((p) => p.rosterId)).size).toBe(9);
    expect(seatedPlayers(state).every((p) => p.characterId === null)).toBe(true);
  });
});

describe('the bag', () => {
  it('deals exactly the chosen characters, one each', () => {
    const state = withBag(seated(7), SEVEN);
    const dealt = seatedPlayers(state)
      .map((p) => p.characterId)
      .sort();
    expect(dealt).toEqual([...SEVEN.characterIds].sort());
    expect(bagIssues(state)).toEqual([]);
  });

  it('swapping one token gives the new one to the same player and leaves everyone else', () => {
    const before = withBag(seated(7), SEVEN);
    const poisoner = seatedPlayers(before).find((p) => p.characterId === 'poisoner')!;
    const others = seatedPlayers(before).filter((p) => p.id !== poisoner.id);
    const after = withBag(before, {
      ...SEVEN,
      characterIds: SEVEN.characterIds.map((id) => (id === 'poisoner' ? 'spy' : id)),
    });
    expect(after.players[poisoner.id]?.characterId).toBe('spy');
    for (const p of others) expect(after.players[p.id]?.characterId).toBe(p.characterId);
  });

  it('gives the Drunk the believed Townsfolk from the bag', () => {
    const bag: Bag = {
      characterIds: ['imp', 'baron', 'drunk', 'saint', 'chef', 'empath', 'slayer'],
      drunkBelieves: 'monk',
      pinned: [],
    };
    const state = withBag(seated(7), bag);
    const drunk = seatedPlayers(state).find((p) => p.characterId === 'drunk')!;
    expect(drunk.believedCharacterId).toBe('monk');
    expect(bagIssues(state)).toEqual([]);
  });

  it('reports the wrong number of characters', () => {
    const short = withBag(seated(8), SEVEN);
    expect(bagIssues(short)).toContain('Choose 1 more character: 8 people are playing.');
    expect(seatedPlayers(short).filter((p) => !p.characterId)).toHaveLength(1);
  });

  it('reports wrong counts, accounting for the Baron', () => {
    const noBaronOutsider = withBag(seated(7), {
      characterIds: ['imp', 'poisoner', 'saint', 'chef', 'empath', 'monk', 'slayer'],
      drunkBelieves: null,
      pinned: [],
    });
    expect(bagIssues(noBaronOutsider)).toEqual([
      'For 7 players you need 5 Townsfolk, 0 Outsiders (you have 4, 1).',
    ]);
    const baronShort = withBag(seated(7), {
      characterIds: ['imp', 'baron', 'saint', 'chef', 'empath', 'monk', 'slayer'],
      drunkBelieves: null,
      pinned: [],
    });
    expect(bagIssues(baronShort)).toEqual([
      'For 7 players with the Baron you need 3 Townsfolk, 2 Outsiders (you have 4, 1).',
    ]);
  });

  it('needs the Drunk’s Townsfolk token, which must not be in play', () => {
    const drunkBag = ['imp', 'baron', 'drunk', 'saint', 'chef', 'empath', 'slayer'];
    expect(
      bagIssues(withBag(seated(7), { characterIds: drunkBag, drunkBelieves: null, pinned: [] })),
    ).toContain('Choose the Townsfolk token you put in the bag instead of the Drunk.');
    expect(
      bagIssues(
        withBag(seated(7), { characterIds: drunkBag, drunkBelieves: 'chef', pinned: [] }),
      )[0],
    ).toContain("must be a Townsfolk that isn't in play");
  });

  it('Travellers in the bag are not counted towards the setup numbers', () => {
    const state = withBag(
      apply(seated(8), [
        { type: 'TravellerPlanned', characterId: 'gunslinger', playerId: null, alignment: null },
      ]),
      { ...SEVEN, characterIds: [...SEVEN.characterIds, 'gunslinger'] },
    );
    expect(bagIssues(state)).toEqual([]);
  });

  it('a random bag is always legal', () => {
    for (let players = 5; players <= 15; players++) {
      const result = randomBag(TROUBLE_BREWING, players);
      if (!('bag' in result)) throw new Error(result.problem);
      expect(bagIssues(withBag(seated(players), result.bag))).toEqual([]);
    }
  });

  it('a random bag builds around the characters picked, and is still legal', () => {
    for (let run = 0; run < 30; run++) {
      const keep = ['baron', 'drunk', 'virgin'];
      const result = randomBag(TROUBLE_BREWING, 8, { keep });
      if (!('bag' in result)) throw new Error(result.problem);
      expect(result.bag.characterIds).toEqual(expect.arrayContaining(keep));
      expect(result.bag.pinned).toEqual(keep);
      expect(bagIssues(withBag(seated(8), result.bag))).toEqual([]);
    }
  });

  it("says why a bag can't be built around the picks", () => {
    const result = randomBag(TROUBLE_BREWING, 7, { keep: ['poisoner', 'spy'] });
    expect(result).toEqual({
      problem: 'You picked 2 Minions, but 7 players have 1. Untap some, or pick fewer.',
    });
    const outsiders = randomBag(TROUBLE_BREWING, 7, { keep: ['saint', 'recluse', 'poisoner'] });
    expect('problem' in outsiders && outsiders.problem).toContain(
      '2 Outsiders, but 7 players have 0',
    );
    // With the Minion left open, it finds the Baron (+2 Outsiders) to make them fit.
    for (let run = 0; run < 20; run++) {
      const withBaron = randomBag(TROUBLE_BREWING, 7, { keep: ['saint', 'recluse'] });
      expect('bag' in withBaron && withBaron.bag.characterIds).toContain('baron');
    }
  });

  it('a Demon bluff that goes in the bag stops being a bluff; the others stay', () => {
    let state = withBag(seated(7), SEVEN);
    state = apply(state, [{ type: 'BluffsSet', characterIds: ['saint', 'mayor', 'soldier'] }]);
    state = withBag(state, {
      ...SEVEN,
      characterIds: SEVEN.characterIds.map((id) => (id === 'slayer' ? 'mayor' : id)),
    });
    expect(state.bluffs).toEqual(['saint', 'soldier']);
    // Nothing changes for bluffs that aren't in the bag.
    const events = bagEvents(state, { ...SEVEN, characterIds: [...SEVEN.characterIds] });
    expect(events.some((e) => e.type === 'BluffsSet')).toBe(false);
  });
});

describe('a red herring chosen as a character, before anyone has theirs', () => {
  const WITH_FT: Bag = {
    characterIds: ['imp', 'poisoner', 'fortuneteller', 'chef', 'empath', 'monk', 'slayer'],
    drunkBelieves: null,
    pinned: [],
  };
  const holder = (state: GameState, characterId: string) =>
    seatedPlayers(state).find((p) => p.characterId === characterId)!.id;
  const swap = (state: GameState, a: string, b: string) =>
    apply(state, [{ type: 'CharactersSwapped', playerIds: [a, b] }]);

  it('is whoever has that character, as characters are handed out or moved', () => {
    let state = apply(withBag(seated(7), WITH_FT), [
      { type: 'RedHerringRoleSet', characterId: 'chef' },
    ]);
    expect(state.redHerringId).toBe(holder(state, 'chef'));
    const other = seatedPlayers(state).find((p) => p.characterId === 'monk')!.id;
    state = swap(state, holder(state, 'chef'), other);
    expect(state.redHerringId).toBe(other);
    expect(state.players[other]!.characterId).toBe('chef');
  });

  it('then stays with that player once the game starts', () => {
    let state = apply(withBag(seated(7), WITH_FT), [
      { type: 'RedHerringRoleSet', characterId: 'chef' },
      { type: 'NightStarted', night: 1 },
    ]);
    const redHerring = state.redHerringId!;
    const monk = holder(state, 'monk');
    state = swap(state, redHerring, monk);
    expect(state.redHerringId).toBe(redHerring);
  });

  it('goes if its character leaves the bag, or the Fortune Teller does', () => {
    const chosen = apply(withBag(seated(7), WITH_FT), [
      { type: 'RedHerringRoleSet', characterId: 'chef' },
    ]);
    const noChef = withBag(chosen, {
      ...WITH_FT,
      characterIds: WITH_FT.characterIds.map((id) => (id === 'chef' ? 'mayor' : id)),
    });
    expect(noChef.redHerringRole).toBeNull();
    expect(noChef.redHerringId).toBeNull();
    const noFortuneTeller = withBag(chosen, {
      ...WITH_FT,
      characterIds: WITH_FT.characterIds.map((id) => (id === 'fortuneteller' ? 'mayor' : id)),
    });
    expect(noFortuneTeller.redHerringId).toBeNull();
  });

  it('choosing a player instead keeps it with them', () => {
    let state = apply(withBag(seated(7), WITH_FT), [
      { type: 'RedHerringRoleSet', characterId: 'chef' },
    ]);
    const empath = holder(state, 'empath');
    state = apply(state, [{ type: 'RedHerringSet', playerId: empath }]);
    expect(state.redHerringRole).toBeNull();
    state = swap(state, empath, holder(state, 'monk'));
    expect(state.redHerringId).toBe(empath);
  });
});
