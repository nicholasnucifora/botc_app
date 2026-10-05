import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { buildGame, type SeatSpec } from '../testing/builders';
import { randomDeal } from './randomDeal';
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
});
