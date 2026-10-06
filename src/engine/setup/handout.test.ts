import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import { handOutDraw, handOutTraveller, travellerTokensLeft } from './handout';

const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Ben', 'drunk', 'monk'],
  ['Sam', 'saint'],
  ['Tom', 'gunslinger', 'evil'],
  ['Lee', 'empath'],
];

/** Hands out every seat in order, skipping the given seats as Travellers. */
function handOutAll(state: GameState, travellerSeats: number[], random: () => number) {
  let next = state;
  for (let seat = 0; seat < next.seats.length; seat++) {
    const events = travellerSeats.includes(seat)
      ? handOutTraveller(next, seat)
      : handOutDraw(next, seat, random);
    next = apply(next, ...events);
  }
  return next;
}

const characters = (state: GameState) =>
  state.seats.map((id) => state.players[id!]!.characterId).sort();

describe('handing out characters on the phone', () => {
  it('hands out exactly the bag, one seat at a time, and never draws a Traveller', () => {
    const start = buildGame(GAME);
    for (let run = 0; run < 30; run++) {
      const done = handOutAll(start, [2], Math.random);
      expect(characters(done)).toEqual(characters(start));
      // Seat 3 (index 2) is the Traveller's.
      expect(done.players[done.seats[2]!]!.characterId).toBe('gunslinger');
    }
  });

  it('keeps the Drunk and the Townsfolk they think they are together', () => {
    const done = handOutAll(buildGame(GAME), [5], () => 0);
    const drunk = Object.values(done.players).find((p) => p.characterId === 'drunk')!;
    expect(drunk.believedCharacterId).toBe('monk');
  });

  it('draws at random from what is left', () => {
    const seen = new Set<string>();
    for (let run = 0; run < 200; run++) {
      const state = apply(buildGame(GAME), ...handOutDraw(buildGame(GAME), 0));
      seen.add(state.players[state.seats[0]!]!.characterId!);
    }
    // Every non-Traveller character can come out first.
    expect([...seen].sort()).toEqual(['chef', 'drunk', 'empath', 'imp', 'poisoner', 'saint']);
  });

  it('counts the Traveller tokens still to hand out', () => {
    const state = buildGame(GAME);
    expect(travellerTokensLeft(state, 0)).toBe(1);
    const skipped = apply(state, ...handOutTraveller(state, 0));
    expect(travellerTokensLeft(skipped, 1)).toBe(0);
  });

  it('locks seats and characters once handed out, until the bag changes', () => {
    const state = apply(buildGame(GAME), { type: 'CharactersHandedOut' });
    expect(state.handedOut).toBe(true);
    const rebagged = apply(state, {
      type: 'BagChosen',
      characterIds: ['imp', 'poisoner', 'chef', 'drunk', 'saint', 'gunslinger', 'empath'],
      drunkBelieves: 'monk',
    });
    expect(rebagged.handedOut).toBe(false);
  });
});
