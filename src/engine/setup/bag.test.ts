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
    .filter((i) => i.section === 'bag')
    .map((i) => i.message);

const SEVEN: Bag = {
  characterIds: ['imp', 'poisoner', 'washerwoman', 'chef', 'empath', 'monk', 'slayer'],
  drunkBelieves: null,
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
    });
    expect(bagIssues(noBaronOutsider)).toEqual([
      'For 7 players you need 5 Townsfolk, 0 Outsiders (you have 4, 1).',
    ]);
    const baronShort = withBag(seated(7), {
      characterIds: ['imp', 'baron', 'saint', 'chef', 'empath', 'monk', 'slayer'],
      drunkBelieves: null,
    });
    expect(bagIssues(baronShort)).toEqual([
      'For 7 players with the Baron you need 3 Townsfolk, 2 Outsiders (you have 4, 1).',
    ]);
  });

  it('needs the Drunk’s Townsfolk token, which must not be in play', () => {
    const drunkBag = ['imp', 'baron', 'drunk', 'saint', 'chef', 'empath', 'slayer'];
    expect(
      bagIssues(withBag(seated(7), { characterIds: drunkBag, drunkBelieves: null })),
    ).toContain('Choose the Townsfolk token you put in the bag instead of the Drunk.');
    expect(
      bagIssues(withBag(seated(7), { characterIds: drunkBag, drunkBelieves: 'chef' }))[0],
    ).toContain("must be a Townsfolk that isn't in play");
  });

  it('Travellers in the bag are not counted towards the setup numbers', () => {
    const state = withBag(seated(8), {
      ...SEVEN,
      characterIds: [...SEVEN.characterIds, 'gunslinger'],
    });
    expect(bagIssues(state)).toEqual([]);
  });

  it('a random bag is always legal', () => {
    for (let players = 5; players <= 15; players++) {
      const state = withBag(seated(players), randomBag(TROUBLE_BREWING, players)!);
      expect(bagIssues(state)).toEqual([]);
    }
  });
});
