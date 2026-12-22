import { describe, expect, it } from 'vitest';
import { getScript } from '../../data/scripts';
import { validateSetup } from './validate';
import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { startingAlignment, type Alignment } from '../model/types';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import {
  canCarryOn,
  placeToken,
  readyForHandout,
  canReroll,
  handOutDraw,
  handoutOrder,
  individualDrawSide,
  partnerTokens,
  handOutReroll,
  rerollsLeft,
  shownCharacter,
  shownTo,
  travellersLeft,
  type Shown,
} from './handout';
import { travellerEvents } from './travellers';

const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Ben', 'drunk', 'monk'],
  ['Sam', 'saint'],
  ['Tom', 'gunslinger', 'evil'],
  ['Lee', 'empath'],
];

/** Who a Traveller is for: someone, or null for anyone at random. */
const traveller = (
  characterId: string,
  playerId: string | null,
  alignment: Alignment | null = null,
): GameEvent => ({ type: 'TravellerPlanned', characterId, playerId, alignment });
/** Tom has to leave early, so the Gunslinger's for him. */
const TOMS = traveller('gunslinger', 'tom', 'evil');

/** Hands out every seat in order. */
function handOutAll(state: GameState, random: () => number = Math.random) {
  let next = state;
  for (let seat = 0; seat < next.seats.length; seat++) {
    next = apply(next, ...handOutDraw(next, seat, random));
  }
  return next;
}

const characters = (state: GameState) =>
  state.seats.map((id) => state.players[id!]!.characterId).sort();
const whoHas = (state: GameState, characterId: string) =>
  Object.values(state.players).find((p) => p.characterId === characterId)!;

describe('Gardener assigns before the private reveal', () => {
  const gardener = { type: 'StorytellerCharacterAdded', characterId: 'gardener' } as const;
  it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
    'shows the exact placements clockwise on %s even with re-rolls and side preferences',
    (script) => {
      const state = buildGame(
        GAME,
        [
          TOMS,
          gardener,
          { type: 'DrawSideSet', playerId: 'zoe', alignment: 'evil' },
          { type: 'RerollsAllowed', playerId: 'zoe', rerolls: 2 },
          { type: 'CharactersSwapped', playerIds: ['zoe', 'mia'] },
          { type: 'StorytellerPositioned', slot: 3 },
        ],
        script,
      );
      expect(handOutAll(state, () => 0.99)).toEqual(state);
      expect(shownTo(state, 0)?.characterId).toBe('chef');
      expect(shownTo(state, 3)?.characterId).toBe('monk');
      expect(shownTo(state, 5)).toEqual({ characterId: 'gunslinger', alignment: 'evil' });
      expect(individualDrawSide(state, 'zoe')).toBeUndefined();
      expect(rerollsLeft(state, 'zoe', [])).toBe(0);
      expect(canReroll(state, 0, ['chef'])).toBe(false);
      expect(handOutReroll(state, 0, ['chef'])).toEqual([]);
      const normal = apply(state, { type: 'StorytellerCharacterRemoved', characterId: 'gardener' });
      expect(individualDrawSide(normal, 'zoe')).toBe('evil');
      expect(rerollsLeft(normal, 'zoe', [])).toBe(2);
      expect(handOutDraw(normal, 0, () => 0)).toHaveLength(1);
    },
  );
  it('protects reserved Travellers while letting other tokens move', () => {
    const table = buildGame(GAME, [TOMS, gardener]);
    expect(placeToken(table, 'zoe', 'tom')).toEqual([]);
    expect(placeToken(table, 'tom', 'mia')).toEqual([]);
    const moved = apply(table, ...placeToken(table, 'ben', 'zoe'));
    expect(shownTo(moved, 0)?.characterId).toBe('monk');
    expect(moved.players.ben!.characterId).toBe('imp');
    expect(moved.players.tom).toEqual(table.players.tom);
  });
  it('checks the actual pair and Traveller alignments before the reveal but allows night prep later', () => {
    const s = buildGame(
      [
        ['A', 'monk'],
        ['B', 'soldier'],
        ['C', 'undertaker'],
        ['D', 'poisoner'],
        ['E', 'imp'],
        ['F', 'gunslinger'],
      ],
      [
        gardener,
        traveller('gunslinger', 'f'),
        { type: 'StorytellerCharacterAdded', characterId: 'angel' },
        { type: 'StorytellerCharacterAdded', characterId: 'revolutionary' },
        { type: 'RevolutionariesPaired', playerIds: ['b', 'c'] },
        { type: 'RevolutionaryDrawSet', draw: 'random' },
      ],
    );
    const ready = (t: GameState) => readyForHandout(t, validateSetup(t, getScript(t.scriptId)));
    expect(ready(s)).toBe(false);
    const aligned = apply(s, { type: 'TravellerAlignmentSet', playerId: 'f', alignment: 'good' });
    expect(ready(aligned)).toBe(true);
    expect(ready(apply(aligned, ...placeToken(aligned, 'b', 'e')))).toBe(false);
  });
  it('keeps the physical order with an already assigned Revolutionary pair', () => {
    const state = buildGame(GAME, [
      gardener,
      TOMS,
      { type: 'StorytellerCharacterAdded', characterId: 'revolutionary' },
      { type: 'RevolutionariesPaired', playerIds: ['mia', 'ben'] },
      { type: 'RevolutionaryDrawSet', draw: 'random' },
    ]);
    expect(handoutOrder(state)).toEqual(state.seats);
    expect(partnerTokens(state)).toEqual([]);
    expect(handOutAll(state, () => 0.8)).toEqual(state);
    expect(canCarryOn(state, 1, { zoe: shownTo(state, 0)! })).toBe(true);
  });
  it('keeps a Lunatic’s Demon token when the Storyteller moves it', () => {
    const state = buildGame(
      [
        ['Ann', 'lunatic'],
        ['Bill', 'po'],
        ['Cleo', 'sailor'],
      ],
      [
        gardener,
        { type: 'DrunkCharacterChosen', playerId: 'ann', believedCharacterId: 'po' },
        { type: 'CharactersSwapped', playerIds: ['ann', 'cleo'] },
      ],
      'bad-moon-rising',
    );
    expect(
      shownTo(
        handOutAll(state, () => 0.99),
        2,
      )?.characterId,
    ).toBe('po');
  });
  it('requires a restart if a Traveller has already seen a different side', () => {
    const state = buildGame(GAME, [TOMS, gardener]);
    const later = apply(state, {
      type: 'TravellerAlignmentSet',
      playerId: 'tom',
      alignment: 'good',
    });
    const seen = Object.fromEntries(
      state.seating.slice(0, 6).map((id, i) => [id, shownTo(state, i)!]),
    );
    expect(canCarryOn(state, 6, seen)).toBe(true);
    expect(canCarryOn(later, 6, seen)).toBe(false);
  });
});

describe('handing out characters on the phone', () => {
  it('hands out exactly the bag, one seat at a time', () => {
    const start = buildGame(GAME, [TOMS]);
    for (let run = 0; run < 30; run++) {
      expect(characters(handOutAll(start))).toEqual(characters(start));
    }
  });

  it('keeps the Drunk and the Townsfolk they think they are together', () => {
    const done = handOutAll(buildGame(GAME, [TOMS]), () => 0);
    expect(whoHas(done, 'drunk').believedCharacterId).toBe('monk');
  });

  it('draws at random from what is left, never a Traveller that is for someone else', () => {
    const seen = new Set<string>();
    const start = buildGame(GAME, [TOMS]);
    for (let run = 0; run < 200; run++) {
      const state = apply(start, ...handOutDraw(start, 0));
      seen.add(state.players.zoe!.characterId!);
    }
    expect([...seen].sort()).toEqual(['chef', 'drunk', 'empath', 'imp', 'poisoner', 'saint']);
  });

  it('gives a Traveller that is for someone to them, wherever they sit', () => {
    for (const name of ['zoe', 'mia', 'lee']) {
      const start = apply(
        buildGame(GAME),
        { type: 'CharactersSwapped', playerIds: ['tom', name] },
        traveller('gunslinger', name, 'good'),
      );
      for (let run = 0; run < 20; run++) {
        expect(whoHas(handOutAll(start), 'gunslinger').id).toBe(name);
      }
    }
  });

  it('gives one that is for someone at random to whoever draws it, anyone as likely', () => {
    const start = buildGame(GAME, [traveller('gunslinger', null, 'evil')]);
    const times: Record<string, number> = {};
    for (let run = 0; run < 1400; run++) {
      const drew = whoHas(handOutAll(start), 'gunslinger');
      // The side you put it on goes with it.
      expect(drew.travellerAlignment).toBe('evil');
      times[drew.id] = (times[drew.id] ?? 0) + 1;
    }
    expect(Object.keys(times)).toHaveLength(7);
    // 200 each, give or take.
    for (const n of Object.values(times)) expect(Math.abs(n - 200)).toBeLessThan(80);
  });

  it('can do both at once: one for someone, and one for anyone else', () => {
    const start = buildGame(
      [...GAME, ['Kit', 'thief', 'good']],
      [TOMS, traveller('thief', null, 'good')],
    );
    const drew = new Set<string>();
    for (let run = 0; run < 300; run++) {
      const done = handOutAll(start);
      expect(done.players.tom!.characterId).toBe('gunslinger');
      expect(done.players.tom!.travellerAlignment).toBe('evil');
      drew.add(whoHas(done, 'thief').id);
    }
    expect([...drew].sort()).toEqual(['ben', 'kit', 'lee', 'mia', 'pat', 'sam', 'zoe']);
  });

  it('knows which Travellers are still to come', () => {
    const start = buildGame(GAME, [TOMS]);
    // Tom is in seat 6.
    expect(travellersLeft(start, 0)).toEqual(['gunslinger']);
    expect(travellersLeft(start, 5)).toEqual(['gunslinger']);
    expect(travellersLeft(start, 6)).toEqual([]);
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

describe('changing something part-way through handing out', () => {
  /** The first `count` seats handed out, with what each of those people was shown. */
  function handOut(start: GameState, count: number) {
    let state = start;
    const shown: Record<string, Shown> = {};
    for (let seat = 0; seat < count; seat++) {
      state = apply(state, ...handOutDraw(state, seat));
      shown[state.seats[seat]!] = shownTo(state, seat)!;
    }
    return { state, shown };
  }

  it('remembers what each person was shown, and the side a Traveller was told', () => {
    const start = buildGame(GAME, [TOMS]);
    const { state, shown } = handOut(start, 7);
    expect(shown.tom).toEqual({ characterId: 'gunslinger', alignment: 'evil' });
    // The Drunk's shown the Monk, so that's what's remembered.
    const drunk = whoHas(state, 'drunk').id;
    expect(shown[drunk]).toEqual({ characterId: 'monk', alignment: null });
    expect(shownTo(buildGame([['Zoe', '']]), 0)).toBeNull();
  });

  it('carries on while everyone who has seen theirs still has it', () => {
    const start = buildGame(GAME, [TOMS]);
    for (let count = 0; count <= 7; count++) {
      const { state, shown } = handOut(start, count);
      expect(canCarryOn(state, count, shown)).toBe(true);
      // Deciding a Traveller's side, or who can re-roll, changes nobody's character.
      const decided = apply(
        state,
        { type: 'TravellerAlignmentSet', playerId: 'tom', alignment: 'good' },
        { type: 'RerollsAllowed', playerId: 'lee', rerolls: 1 },
      );
      expect(canCarryOn(decided, count, shown)).toBe(true);
    }
  });

  it('starts again when someone who has seen theirs has a different one now', () => {
    const { state, shown } = handOut(buildGame(GAME, [TOMS]), 3);
    // Zoe was shown a character, and then she's the one who has to leave early.
    const given = apply(
      state,
      ...travellerEvents(state, 'scapegoat', { playerId: 'zoe', alignment: 'good' }),
    );
    expect(canCarryOn(given, 3, shown)).toBe(false);
    // Nor when they've gone, or someone who hasn't seen one has their seat.
    expect(canCarryOn(apply(state, { type: 'PlayerRemoved', playerId: 'zoe' }), 2, shown)).toBe(
      false,
    );
    const [zoe, pat, mia, ben, ...rest] = state.seats;
    const moved = apply(state, {
      type: 'SeatsArranged',
      seats: [ben!, pat!, mia!, zoe!, ...rest],
    });
    expect(canCarryOn(moved, 3, shown)).toBe(false);
  });

  it('carries on when only people who are still to come are changed', () => {
    const { state, shown } = handOut(buildGame(GAME, [TOMS]), 3);
    // Tom's Gunslinger is Lee's instead: neither of them has had the phone yet.
    const given = apply(
      state,
      ...travellerEvents(state, 'gunslinger', { playerId: 'lee', alignment: 'evil' }),
    );
    expect(canCarryOn(given, 3, shown)).toBe(true);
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

  it("draws a different character from those still to hand out, never someone's Traveller", () => {
    const start = buildGame(GAME, [TOMS, allow('mia', 1)]);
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
    const start = buildGame(GAME, [TOMS, allow('mia', 2)]);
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

  it("has nothing to draw when everything left is someone's Traveller or one they've had", () => {
    const start = buildGame(GAME, [TOMS, allow('lee', 1), allow('sam', 1)]);
    // Lee is last.
    expect(canReroll(start, 6, ['empath'])).toBe(false);
    expect(handOutReroll(start, 6, ['empath'])).toEqual([]);
    // After Sam: Tom (given his Traveller) and Lee (the Empath).
    expect(canReroll(start, 4, ['saint'])).toBe(true);
    expect(canReroll(start, 4, ['saint', 'empath'])).toBe(false);
  });

  it('can draw a Traveller that is for anyone, and put it back', () => {
    const start = buildGame(GAME, [traveller('gunslinger', null), allow('mia', 1)]);
    const seen = new Set<string>();
    for (let run = 0; run < 200; run++) {
      const after = apply(start, ...handOutReroll(start, MIA, ['chef']));
      seen.add(after.players.mia!.characterId!);
    }
    expect([...seen].sort()).toEqual(['drunk', 'empath', 'gunslinger', 'saint']);
    const holding = apply(start, { type: 'CharactersSwapped', playerIds: ['mia', 'tom'] });
    expect(canReroll(holding, MIA, ['gunslinger'])).toBe(true);
  });

  it("isn't for someone who was given a Traveller: it's theirs", () => {
    const start = buildGame(GAME, [TOMS, allow('tom', 2)]);
    expect(rerollsLeft(start, 'tom', [])).toBe(0);
    expect(canReroll(start, 5, ['gunslinger'])).toBe(false);
    expect(handOutReroll(start, 5, ['gunslinger'])).toEqual([]);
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

  it('never draws a Traveller while there is one from their side', () => {
    const start = buildGame(GAME, [traveller('gunslinger', null, 'good'), side('zoe', 'good')]);
    for (let run = 0; run < 200; run++) {
      const after = apply(start, ...handOutDraw(start, 0));
      expect(after.players.zoe!.characterId).not.toBe('gunslinger');
    }
  });

  it('someone set to evil draws an evil one', () => {
    for (let run = 0; run < 100; run++) {
      const start = buildGame(GAME, [side('zoe', 'evil')]);
      expect(sideOf(apply(start, ...handOutDraw(start, 0)), 'zoe')).toBe('evil');
    }
  });

  it('if their side has all been handed out, they get whatever is left', () => {
    // From seat 3 on, nothing evil is left (the Imp and the Poisoner are in seats 1 and 2).
    const start = buildGame(GAME, [TOMS, side('mia', 'evil')]);
    for (let run = 0; run < 100; run++) {
      const after = apply(start, ...handOutDraw(start, 2));
      expect(sideOf(after, 'mia')).toBe('good');
    }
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
