import { describe, expect, it } from 'vitest';
import { getCharacter } from '../../data/characters';
import { TROUBLE_BREWING } from '../../data/scripts';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { Alignment } from '../model/types';
import { isTraveller, seatedPlayers } from '../selectors/players';
import { seeded } from '../testing/randomGame';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import { bagEvents, randomBag } from './bag';
import { emptyBagEvents, preparedBagEvents } from './preparedBags';
import {
  removePlayerEvents,
  roomForTraveller,
  travellerEvents,
  travellerGivenTo,
  travellersInBag,
  withoutTravellerEvents,
} from './travellers';
import { validateSetup } from './validate';

const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'mayor'];
const NAMES = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy'];
const people = (count: number): SeatSpec[] => NAMES.slice(0, count).map((name) => [name, '']);
const chosen = (characterIds: string[]): GameEvent => ({
  type: 'BagChosen',
  characterIds,
  drunkBelieves: null,
});

/** People with nothing dealt yet, and these characters then put in the bag. */
function game(count: number, characterIds: string[] = []): GameState {
  const state = buildGame(people(count), [chosen([])]);
  return apply(state, ...bagEvents(state, { characterIds, drunkBelieves: null, pinned: [] }));
}
const give = (
  state: GameState,
  characterId: string,
  playerId: string | null,
  alignment: Alignment | null = null,
  random?: () => number,
) => apply(state, ...travellerEvents(state, characterId, { playerId, alignment }, random));
const whoHas = (state: GameState, characterId: string) =>
  seatedPlayers(state).find((p) => p.characterId === characterId)?.id;
const held = (state: GameState) =>
  seatedPlayers(state)
    .flatMap((p) => p.characterId ?? [])
    .sort();
const asks = (state: GameState) =>
  validateSetup(state, TROUBLE_BREWING)
    .filter((i) => i.topic === 'travellers')
    .map((i) => i.message);

describe('who a Traveller is for', () => {
  it('goes straight to someone in particular, and they stay out of the deal', () => {
    for (let run = 0; run < 30; run++) {
      let state = give(game(8), 'scapegoat', 'ben', 'good');
      expect(whoHas(state, 'scapegoat')).toBe('ben');
      expect(state.players.ben!.travellerAlignment).toBe('good');
      state = apply(
        state,
        ...bagEvents(state, { ...state.bag!, characterIds: ['scapegoat', ...SEVEN] }),
      );
      expect(whoHas(state, 'scapegoat')).toBe('ben');
      expect(held(state)).toEqual(['scapegoat', ...SEVEN].sort());
      expect(validateSetup(state, TROUBLE_BREWING).filter((i) => i.section === 'grimoire')).toEqual(
        [],
      );
    }
  });

  it('takes the place of what they had, which goes to whoever has nothing', () => {
    const before = game(8, SEVEN);
    const free = seatedPlayers(before).find((p) => !p.characterId)!.id;
    const ben = before.players.ben!.characterId;
    const state = give(before, 'scapegoat', 'ben');
    expect(whoHas(state, 'scapegoat')).toBe('ben');
    if (free !== 'ben') expect(whoHas(state, ben!)).toBe(free);
    expect(held(state)).toEqual(['scapegoat', ...SEVEN].sort());
  });

  it('goes to whoever it is dealt to when it is for someone at random', () => {
    const got = new Set<string>();
    for (let run = 0; run < 200; run++)
      got.add(whoHas(give(game(8), 'scapegoat', null), 'scapegoat')!);
    expect(got.size).toBe(8);
  });

  it('can be one for someone and one at random, in either order', () => {
    for (let run = 0; run < 60; run++) {
      let state = game(9);
      state = run % 2 ? give(state, 'scapegoat', 'ben') : give(state, 'thief', null);
      state = run % 2 ? give(state, 'thief', null) : give(state, 'scapegoat', 'ben');
      state = apply(
        state,
        ...bagEvents(state, {
          ...state.bag!,
          characterIds: [...state.bag!.characterIds, ...SEVEN],
        }),
      );
      expect(whoHas(state, 'scapegoat')).toBe('ben');
      expect(whoHas(state, 'thief')).toBeDefined();
      expect(held(state)).toEqual(['scapegoat', 'thief', ...SEVEN].sort());
      expect(
        travellersInBag(state)
          .map((t) => t.id)
          .sort(),
      ).toEqual(['scapegoat', 'thief']);
      expect(asks(state)).toEqual([]);
    }
  });

  it('can go to someone else instead, who swaps with them', () => {
    const before = give(give(game(8), 'scapegoat', 'ben', 'evil'), 'scapegoat', 'ben', 'evil');
    const full = apply(
      before,
      ...bagEvents(before, { ...before.bag!, characterIds: ['scapegoat', ...SEVEN] }),
    );
    const hal = full.players.hal!.characterId!;
    const state = give(full, 'scapegoat', 'hal', 'evil');
    expect(whoHas(state, 'scapegoat')).toBe('hal');
    expect(state.players.hal!.travellerAlignment).toBe('evil');
    expect(state.players.ben!.characterId).toBe(hal);
    expect(state.players.ben!.travellerAlignment).toBeNull();
  });

  it('is dealt again when it was for someone and now anyone could get it', () => {
    let start = give(give(game(9), 'scapegoat', 'ben', 'good'), 'thief', 'cat');
    start = apply(
      start,
      ...bagEvents(start, { ...start.bag!, characterIds: ['scapegoat', 'thief', ...SEVEN] }),
    );
    const got = new Set<string>();
    for (let run = 0; run < 300; run++) {
      const state = give(start, 'scapegoat', null, 'good');
      const now = whoHas(state, 'scapegoat')!;
      got.add(now);
      expect(state.players[now]!.travellerAlignment).toBe('good');
      expect(held(state)).toEqual(held(start));
      expect(whoHas(state, 'thief')).toBe('cat');
    }
    // Anyone but Cat, who has the Thief. Ben might get it again.
    expect([...got].sort()).toEqual(['ann', 'ben', 'dan', 'eve', 'fay', 'gus', 'hal', 'ivy']);
  });

  it('is asked about until it is said', () => {
    // Added before the app asked.
    const old = game(8, ['scapegoat', ...SEVEN]);
    expect(asks(old)).toEqual(["Who's the Scapegoat? Choose someone, or someone at random."]);
    expect(asks(give(old, 'scapegoat', 'ben'))).toEqual([]);
    expect(asks(give(old, 'scapegoat', null))).toEqual([]);
    // Once they've been handed out it's whoever has it.
    expect(asks(apply(old, { type: 'CharactersHandedOut' }))).toEqual([]);
  });

  it("leaves everyone's characters alone when that's who has it already", () => {
    const old = apply(game(8, ['scapegoat', ...SEVEN]), { type: 'CharactersHandedOut' });
    const holder = whoHas(old, 'scapegoat')!;
    for (const playerId of [holder, null]) {
      const state = give(old, 'scapegoat', playerId);
      expect(state.players).toEqual(old.players);
      expect(state.handedOut).toBe(true);
    }
  });

  it('goes with the token when it is dragged to someone else', () => {
    let state = give(game(8, SEVEN), 'scapegoat', 'ben', 'good');
    state = apply(state, { type: 'CharactersSwapped', playerIds: ['dan', 'ben'] });
    expect(whoHas(state, 'scapegoat')).toBe('dan');
    expect(state.travellerPlans.scapegoat).toEqual({ playerId: 'dan', alignment: 'good' });
    // And two that are swapped with each other.
    state = give(state, 'thief', 'ann');
    state = apply(state, { type: 'CharactersSwapped', playerIds: ['ann', 'dan'] });
    expect(travellerGivenTo(state, 'ann')).toBe('scapegoat');
    expect(travellerGivenTo(state, 'dan')).toBe('thief');
    // One for anyone is still for anyone.
    state = give(state, 'thief', null);
    const holder = whoHas(state, 'thief')!;
    const other = seatedPlayers(state).find((p) => !isTraveller(p))!.id;
    state = apply(state, { type: 'CharactersSwapped', playerIds: [holder, other] });
    expect(state.travellerPlans.thief!.playerId).toBeNull();
  });

  it('is asked again when whoever it was for leaves the game', () => {
    const start = give(give(game(9, SEVEN), 'scapegoat', 'ben', 'good'), 'thief', null);
    for (const type of ['PlayerRemoved', 'PlayerUnseated'] as const) {
      const state = apply(start, { type, playerId: 'ben' });
      expect(asks(state)).toEqual(["Who's the Scapegoat? Choose someone, or someone at random."]);
      expect(state.travellerPlans.thief).toBeDefined();
      expect(whoHas(give(state, 'scapegoat', 'cat'), 'scapegoat')).toBe('cat');
    }
  });

  it('goes when the person it was given to is taken out of the game', () => {
    const start = give(give(game(9, SEVEN), 'scapegoat', 'ben', 'evil'), 'thief', null);
    const state = apply(start, ...removePlayerEvents(start, 'ben'));
    expect(travellersInBag(state).map((t) => t.id)).toEqual(['thief']);
    // Nobody else's character changes, and there's nothing to put right.
    for (const p of seatedPlayers(state)) {
      expect(p.characterId).toBe(start.players[p.id]!.characterId);
    }
    expect(held(state)).toEqual([...SEVEN, 'thief'].sort());
    expect(asks(state)).toEqual([]);

    // Anyone else's character stays in the bag, the Thief at random included.
    for (const { id } of seatedPlayers(start).filter((p) => p.id !== 'ben')) {
      const without = apply(start, ...removePlayerEvents(start, id));
      expect(without.bag).toEqual(start.bag);
      expect(without.players[id]).toBeUndefined();
      expect(without.travellerPlans).toEqual(start.travellerPlans);
    }
  });

  it("nobody's given two: the first is asked about again", () => {
    const state = give(give(game(9), 'scapegoat', 'ben'), 'thief', 'ben');
    expect(travellerGivenTo(state, 'ben')).toBe('thief');
    expect(whoHas(state, 'thief')).toBe('ben');
    expect(asks(state)).toEqual(["Who's the Scapegoat? Choose someone, or someone at random."]);
  });

  it('is forgotten when the Traveller is taken out', () => {
    const start = give(game(8, SEVEN), 'scapegoat', 'ben', 'good');
    const state = apply(start, ...withoutTravellerEvents(start, 'scapegoat'));
    expect(travellersInBag(state)).toEqual([]);
    expect(state.travellerPlans).toEqual({});
    expect(held(state)).toEqual([...SEVEN].sort());
    expect(state.players.ben!.travellerAlignment).toBeNull();
    // Putting it back asks again.
    expect(
      asks(apply(state, ...bagEvents(state, { ...state.bag!, characterIds: ['scapegoat'] }))),
    ).toHaveLength(1);
  });

  it('stays as it was said through a random bag, a prepared one and starting again', () => {
    const start = give(give(game(9), 'scapegoat', 'ben', 'good'), 'thief', null, 'evil');
    const random = randomBag(TROUBLE_BREWING, 7);
    if (!('bag' in random)) throw new Error(random.problem);
    const prepared = {
      id: 'b',
      preparedBy: 'josh',
      playerCount: 7,
      characterIds: SEVEN,
      drunkBelieves: null,
      storytellerCharacters: [],
      bluffs: ['saint', 'butler', 'soldier'],
      redHerring: null,
    };
    for (const events of [
      bagEvents(start, {
        ...random.bag,
        characterIds: [...random.bag.characterIds, 'scapegoat', 'thief'],
      }),
      preparedBagEvents(start, prepared, { preparedByName: 'Josh' }),
      emptyBagEvents(start),
    ]) {
      const state = apply(start, ...events);
      expect(state.travellerPlans).toEqual(start.travellerPlans);
      expect(whoHas(state, 'scapegoat')).toBe('ben');
      expect(state.players.ben!.travellerAlignment).toBe('good');
      const thief = whoHas(state, 'thief')!;
      expect(thief).not.toBe('ben');
      expect(state.players[thief]!.travellerAlignment).toBe('evil');
    }
  });
});

describe('which side a Traveller is on', () => {
  it('goes with it to whoever gets it, even if nobody could be dealt it yet', () => {
    // Everyone has a character, so there's nobody to deal the Scapegoat to.
    const full = give(game(7, SEVEN), 'scapegoat', null, 'evil');
    expect(whoHas(full, 'scapegoat')).toBeUndefined();
    const state = apply(
      full,
      ...bagEvents(full, { ...full.bag!, characterIds: ['scapegoat', ...SEVEN.slice(1)] }),
    );
    expect(state.players[whoHas(state, 'scapegoat')!]!.travellerAlignment).toBe('evil');
  });

  it("can be decided later without moving anyone's character, or handing out again", () => {
    for (const playerId of ['ben', null]) {
      const given = give(game(8, SEVEN), 'scapegoat', playerId);
      const before = apply(given, { type: 'CharactersHandedOut' });
      const holder = whoHas(before, 'scapegoat')!;
      expect(before.players[holder]!.travellerAlignment).toBeNull();
      const after = give(before, 'scapegoat', playerId, 'evil');
      expect(after.handedOut).toBe(true);
      expect(after.players[holder]!.travellerAlignment).toBe('evil');
      expect(held(after)).toEqual(held(before));
      // Changed on whoever has it, the plan keeps up.
      const changed = apply(after, {
        type: 'TravellerAlignmentSet',
        playerId: holder,
        alignment: 'good',
      });
      expect(changed.travellerPlans.scapegoat).toEqual({ playerId, alignment: 'good' });
    }
  });
});

describe('room for a Traveller', () => {
  it('needs at least 5 others', () => {
    expect(roomForTraveller(game(5))).toBe(false);
    expect(roomForTraveller(game(6))).toBe(true);
    expect(roomForTraveller(give(game(6), 'scapegoat', null))).toBe(false);
    expect(roomForTraveller(give(game(7), 'scapegoat', 'ben'))).toBe(true);
  });
});

describe('saying who a Traveller is for', () => {
  const planned = (characterId: string, playerId: string | null): GameEvent => ({
    type: 'TravellerPlanned',
    characterId,
    playerId,
    alignment: null,
  });

  it('is only for Travellers, people who are playing, and before the game starts', () => {
    const state = game(8, SEVEN);
    expect(() => apply(state, planned('chef', 'ben'))).toThrow("isn't a Traveller");
    expect(() => apply(state, planned('thief', 'zed'))).toThrow('unknown player');
    const started = apply(state, { type: 'NightStarted', night: 1 });
    expect(() => apply(started, planned('thief', 'ben'))).toThrow('the game has started');
  });
});

describe('whatever happens while setting up', () => {
  it('everyone given a Traveller has it, and each character is with one person at most', () => {
    const TRAVELLER_IDS = ['scapegoat', 'thief', 'beggar', 'gunslinger'];
    for (let seed = 1; seed <= 60; seed++) {
      const random = seeded(seed);
      const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
      let state = game(9);
      for (let step = 0; step < 40; step++) {
        const ids = seatedPlayers(state).map((p) => p.id);
        const inBag = travellersInBag(state).map((t) => t.id);
        const free = ids.filter((id) => !travellerGivenTo(state, id));
        const roll = random();
        if (roll < 0.35) {
          const id = pick(TRAVELLER_IDS);
          const to = random() < 0.4 || free.length === 0 ? null : pick(free);
          state = give(state, id, to, pick(['good', 'evil', null] as const), random);
        } else if (roll < 0.5 && inBag.length > 0) {
          state = apply(state, ...withoutTravellerEvents(state, pick(inBag), random));
        } else if (roll < 0.7) {
          const result = randomBag(TROUBLE_BREWING, 5 + Math.floor(random() * 5), { random });
          if (!('bag' in result)) throw new Error(result.problem);
          const characterIds = [...result.bag.characterIds, ...inBag];
          state = apply(state, ...bagEvents(state, { ...result.bag, characterIds }, random));
        } else if (roll < 0.95) {
          const [a, b] = [pick(ids), pick(ids)];
          if (a !== b) state = apply(state, { type: 'CharactersSwapped', playerIds: [a, b] });
        } else if (ids.length > 7) {
          const id = pick(ids);
          state = apply(
            state,
            ...(random() < 0.5
              ? removePlayerEvents(state, id, random)
              : [{ type: 'PlayerRemoved' as const, playerId: id }]),
          );
        }

        const characters = held(state);
        expect(new Set(characters).size).toBe(characters.length);
        for (const id of characters) expect(state.bag!.characterIds).toContain(id);
        for (const [id, plan] of Object.entries(state.travellerPlans)) {
          expect(getCharacter(id).team).toBe('traveller');
          expect(state.bag!.characterIds).toContain(id);
          if (plan.playerId) expect(whoHas(state, id)).toBe(plan.playerId);
          const holder = whoHas(state, id);
          if (holder && plan.alignment) {
            expect(state.players[holder]!.travellerAlignment).toBe(plan.alignment);
          }
        }
      }
    }
  });
});
