import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { buildGame, type SeatSpec } from '../testing/builders';
import { dealGameEvents, randomDeal } from './randomDeal';
import { replay } from '../reducer';
import { validateSetup } from './validate';

describe('randomDeal', () => {
  it('always deals a legal Trouble Brewing setup for 5–15 players', () => {
    for (let players = 5; players <= 15; players++) {
      for (let run = 0; run < 40; run++) {
        const deal = randomDeal(TROUBLE_BREWING, players)!;
        expect(deal).toHaveLength(players);
        const seats: SeatSpec[] = deal.map((d, i) => [
          `P${i}`,
          d.characterId,
          d.believedCharacterId,
        ]);
        const issues = validateSetup(buildGame(seats), TROUBLE_BREWING).filter(
          (i) => i.section === 'grimoire',
        );
        expect(issues).toEqual([]);
      }
    }
  });

  it('gives no deal outside 5–15 players', () => {
    expect(randomDeal(TROUBLE_BREWING, 4)).toBeNull();
    expect(randomDeal(TROUBLE_BREWING, 16)).toBeNull();
  });

  it('deals a whole game: everyone seated, every seat with a legal role', () => {
    let n = 0;
    const people = Array.from({ length: 9 }, (_, i) => ({ name: `P${i}`, rosterId: `r${i}` }));
    const events = dealGameEvents(TROUBLE_BREWING, people, () => `id${++n}`);
    const state = replay([
      { type: 'GameCreated', gameId: 'g', scriptId: 'trouble-brewing' },
      ...events,
    ]);
    expect(state.seats).toHaveLength(9);
    expect(state.seats.includes(null)).toBe(false);
    expect(new Set(Object.values(state.players).map((p) => p.rosterId)).size).toBe(9);
    const issues = validateSetup(state, TROUBLE_BREWING).filter((i) => i.section === 'grimoire');
    expect(issues).toEqual([]);
  });

  it('leaves extra people (likely Travellers) without a role above 15', () => {
    let n = 0;
    const people = Array.from({ length: 17 }, (_, i) => ({ name: `P${i}`, rosterId: null }));
    const state = replay([
      { type: 'GameCreated', gameId: 'g', scriptId: 'trouble-brewing' },
      ...dealGameEvents(TROUBLE_BREWING, people, () => `id${++n}`),
    ]);
    const roles = Object.values(state.players).filter((p) => p.characterId).length;
    expect(roles).toBe(15);
  });
});
