import { describe, expect, it } from 'vitest';
import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { startingAlignment, type Alignment } from '../model/types';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import {
  canReroll,
  handOutDraw,
  handOutReroll,
  handOutTraveller,
  rerollsLeft,
  shownCharacter,
  travellerTokensLeft,
} from './handout';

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

describe('re-rolls (a house rule, not in the official rules)', () => {
  const allow = (playerId: string, rerolls: number): GameEvent => ({
    type: 'RerollsAllowed',
    playerId,
    rerolls,
  });
  // Seat 3 (index 2) is Mia, the Chef. Still to come after her: Ben (the Drunk, shown the Monk),
  // Sam (Saint), Tom (a Traveller) and Lee (Empath).
  const MIA = 2;

  it('is set for one player at a time, and 0 takes it away', () => {
    const state = buildGame(GAME, [allow('mia', 1)]);
    expect(state.rerollsAllowed).toEqual({ mia: 1 });
    expect(apply(state, allow('mia', 0)).rerollsAllowed).toEqual({});
  });

  it('goes with the person, not their character', () => {
    const state = apply(buildGame(GAME, [allow('mia', 1)]), {
      type: 'CharactersSwapped',
      playerIds: ['mia', 'zoe'],
    });
    expect(state.rerollsAllowed).toEqual({ mia: 1 });
    // Taken out of the game (or replaced by someone else): it goes with them.
    expect(apply(state, { type: 'PlayerRemoved', playerId: 'mia' }).rerollsAllowed).toEqual({});
    expect(apply(state, { type: 'PlayerUnseated', playerId: 'mia' }).rerollsAllowed).toEqual({});
  });

  it('counts how many are left', () => {
    const state = buildGame(GAME, [allow('mia', 2)]);
    expect(rerollsLeft(state, 'mia', [])).toBe(2);
    expect(rerollsLeft(state, 'mia', ['chef'])).toBe(1);
    expect(rerollsLeft(state, 'mia', ['chef', 'saint'])).toBe(0);
    expect(rerollsLeft(state, 'zoe', [])).toBe(0);
  });

  it('draws a different character from those still to hand out, never a Traveller', () => {
    const start = buildGame(GAME, [allow('mia', 1)]);
    const seen = new Set<string>();
    for (let run = 0; run < 200; run++) {
      const after = apply(start, ...handOutReroll(start, MIA, ['chef']));
      seen.add(after.players.mia!.characterId!);
      // The bag is the same: the Chef just went back in.
      expect(characters(after)).toEqual(characters(start));
    }
    expect([...seen].sort()).toEqual(['drunk', 'empath', 'saint']);
  });

  it('never gives back one they put back, and goes by what they see (the Drunk sees the Monk)', () => {
    const start = buildGame(GAME, [allow('mia', 2)]);
    for (let run = 0; run < 100; run++) {
      const once = apply(start, ...handOutReroll(start, MIA, ['chef', 'monk']));
      const second = shownCharacter(once.players.mia!)!;
      expect(['saint', 'empath']).toContain(second);
      const twice = apply(once, ...handOutReroll(once, MIA, ['chef', 'monk', second]));
      expect(['saint', 'empath'].filter((c) => c !== second)).toContain(
        shownCharacter(twice.players.mia!),
      );
    }
  });

  it("has nothing to draw when everything left is a Traveller or one they've had", () => {
    const start = buildGame(GAME, [allow('lee', 1), allow('sam', 1)]);
    // Lee is last.
    expect(canReroll(start, 6, ['empath'])).toBe(false);
    expect(handOutReroll(start, 6, ['empath'])).toEqual([]);
    // After Sam: Tom (a Traveller) and Lee (the Empath).
    expect(canReroll(start, 4, ['saint'])).toBe(true);
    expect(canReroll(start, 4, ['saint', 'empath'])).toBe(false);
  });
});

describe('drawing a side (a house rule, not in the official rules)', () => {
  const side = (playerId: string, alignment: Alignment | null): GameEvent => ({
    type: 'DrawSideSet',
    playerId,
    alignment,
  });
  const sideOf = (state: GameState, id: string) =>
    startingAlignment(getCharacter(state.players[id]!.characterId!).team);

  it('is set for one player at a time, and taken away again', () => {
    const state = buildGame(GAME, [side('zoe', 'good')]);
    expect(state.drawSide).toEqual({ zoe: 'good' });
    expect(apply(state, side('zoe', null)).drawSide).toEqual({});
    expect(apply(state, { type: 'PlayerRemoved', playerId: 'zoe' }).drawSide).toEqual({});
  });

  it('someone set to good draws a good character while there is one (the Drunk counts)', () => {
    const seen = new Set<string>();
    for (let run = 0; run < 200; run++) {
      const start = buildGame(GAME, [side('zoe', 'good')]);
      const after = apply(start, ...handOutDraw(start, 0));
      expect(sideOf(after, 'zoe')).toBe('good');
      seen.add(after.players.zoe!.characterId!);
    }
    expect([...seen].sort()).toEqual(['chef', 'drunk', 'empath', 'saint']);
  });

  it('someone set to evil draws an evil one', () => {
    for (let run = 0; run < 100; run++) {
      const start = buildGame(GAME, [side('zoe', 'evil')]);
      expect(sideOf(apply(start, ...handOutDraw(start, 0)), 'zoe')).toBe('evil');
    }
  });

  it('if their side has all been handed out, they get whatever is left', () => {
    // From seat 3 on, nothing evil is left (the Imp and the Poisoner are in seats 1 and 2).
    const start = buildGame(GAME, [side('mia', 'evil')]);
    const after = apply(start, ...handOutDraw(start, 2));
    expect(sideOf(after, 'mia')).toBe('good');
  });

  it('a re-roll stays on their side too', () => {
    for (let run = 0; run < 100; run++) {
      const start = buildGame(GAME, [
        side('zoe', 'good'),
        { type: 'RerollsAllowed', playerId: 'zoe', rerolls: 1 },
      ]);
      const after = apply(start, ...handOutReroll(start, 0, ['imp']));
      expect(sideOf(after, 'zoe')).toBe('good');
    }
  });
});
