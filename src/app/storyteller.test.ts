import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { store, preparedBagSchema, type Friend, type PreparedBag } from './persistence/db';
import type { GameEvent } from '../engine/model/events';
import { buildGame, type SeatSpec } from '../engine/testing/builders';
import { useFriends } from './friends';
import { useGameStore } from './gameStore';
import { bagForGame, bagMakers, bagsOf, othersBags, usePreparedBags } from './preparedBags';
import { useSettings } from './settings';
import { chooseStoryteller, playingTonight, storytellerOf, useMeChoice } from './storyteller';

const friend = (id: string, active = true): Friend => ({
  id,
  name: id,
  active,
  addedAt: '2026-11-01T00:00:00.000Z',
});

const bag = (id: string, preparedBy: string | null): PreparedBag => ({
  id,
  scriptId: 'trouble-brewing',
  playerCount: 7,
  characterIds: ['imp'],
  drunkBelieves: null,
  storytellerCharacters: [],
  bluffs: [],
  redHerring: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  usedBy: null,
  preparedBy,
});

const CONTENTS = {
  playerCount: 7,
  characterIds: ['imp'],
  drunkBelieves: null,
  storytellerCharacters: [],
  bluffs: [],
  redHerring: null,
};

describe('who gets a seat', () => {
  const friends = [friend('mia'), friend('josh'), friend('sam', false)];

  it('the Storyteller gets no seat', () => {
    expect(playingTonight(friends, 'josh').map((f) => f.id)).toEqual(['mia']);
  });

  it('with nobody storytelling, everyone playing tonight does', () => {
    expect(playingTonight(friends, null).map((f) => f.id)).toEqual(['mia', 'josh']);
    expect(playingTonight(friends, undefined).map((f) => f.id)).toEqual(['mia', 'josh']);
  });
});

describe('several people at once', () => {
  const friends = [friend('nick'), friend('josh')];
  const nick = friends[0]!;
  const josh = friends[1]!;
  const noted = () => useGameStore.getState().state!.storyteller?.rosterId;
  beforeEach(async () => {
    const previous = useGameStore.getState().game;
    if (previous) await store.deleteGame(previous.id);
    useFriends.setState({ friends });
    useSettings.setState({ storyteller: 'nick' });
    await useGameStore
      .getState()
      .create('trouble-brewing', [{ type: 'StorytellerSet', rosterId: 'nick', name: 'nick' }]);
  });

  it("saying who you are to make a bag doesn't change who's storytelling", () => {
    useMeChoice.getState().choose('josh');
    expect(useSettings.getState().storyteller).toBe('nick');
    expect(noted()).toBe('nick');
  });

  it("someone signing up for the next game on their phone doesn't take over this one", () => {
    useSettings.getState().applyRemote({ storyteller: 'josh' });
    expect(useSettings.getState().storyteller).toBe('josh');
    expect(storytellerOf(useGameStore.getState().state!, friends, josh)).toEqual(nick);
  });

  it('changing it on the phone setting the game up does', () => {
    chooseStoryteller('josh');
    expect(useSettings.getState().storyteller).toBe('josh');
    expect(noted()).toBe('josh');
    // Nobody signed up for the next one: someone's still running this one.
    chooseStoryteller(null);
    expect(noted()).toBe('josh');
  });

  it('a game that has started keeps whoever is running it', () => {
    useGameStore.getState().dispatch({ type: 'NightStarted', night: 1 });
    chooseStoryteller('josh');
    expect(useSettings.getState().storyteller).toBe('josh');
    expect(noted()).toBe('nick');
  });

  it('a game from before it was noted goes by who has signed up', () => {
    expect(storytellerOf({ storyteller: null }, friends, josh)).toEqual(josh);
  });
});

describe('whose prepared bags show', () => {
  const bags = [bag('a', 'josh'), bag('b', 'nick'), bag('old', null)];

  it('a Storyteller sees only the bags they made', () => {
    expect(bagsOf(bags, 'josh').map((b) => b.id)).toEqual(['a']);
    expect(bagsOf(bags, 'nick').map((b) => b.id)).toEqual(['b']);
  });

  it('nobody sees anything without saying who they are', () => {
    expect(bagsOf(bags, null)).toEqual([]);
    expect(bagsOf(bags, undefined)).toEqual([]);
    expect(bagsOf(null, 'josh')).toEqual([]);
  });

  it('nobody sees a bag from before bags had owners', () => {
    for (const storyteller of ['josh', 'nick', null, undefined]) {
      expect(bagsOf(bags, storyteller).map((b) => b.id)).not.toContain('old');
    }
  });
});

describe("using someone else's bag", () => {
  const at = (id: string, preparedBy: string | null, createdAt: string): PreparedBag => ({
    ...bag(id, preparedBy),
    createdAt,
  });
  const game = { scriptId: 'trouble-brewing', playerCount: 7, gameId: 'g1' };

  it("lists other people's bags for this game by who made them, oldest first", () => {
    const bags = [
      at('j2', 'josh', '2026-11-03T00:00:00.000Z'),
      at('j1', 'josh', '2026-11-01T00:00:00.000Z'),
      at('n1', 'nick', '2026-11-02T00:00:00.000Z'),
      at('mine', 'ed', '2026-11-01T00:00:00.000Z'),
      at('old', null, '2026-10-01T00:00:00.000Z'),
      { ...at('big', 'josh', '2026-11-01T00:00:00.000Z'), playerCount: 9 },
      { ...at('busy', 'josh', '2026-11-01T00:00:00.000Z'), usedBy: 'another-game' },
      { ...at('ours', 'nick', '2026-11-04T00:00:00.000Z'), usedBy: 'g1' },
    ];
    const others = othersBags(bags, 'ed', game).map((o) => [o.preparedBy, o.bags.map((b) => b.id)]);
    expect(others).toEqual([
      ['josh', ['j1', 'j2']],
      ['nick', ['n1', 'ours']],
    ]);
  });

  it('with nobody storytelling, everyone is someone else', () => {
    const bags = [at('j1', 'josh', '2026-11-01T00:00:00.000Z')];
    expect(othersBags(bags, null, game).map((o) => o.preparedBy)).toEqual(['josh']);
  });
});

describe('who has bags ready', () => {
  const tb = (id: string, playerCount: number, preparedBy: string | null): PreparedBag => ({
    ...bag(id, preparedBy),
    playerCount,
  });
  const asObject = (makers: ReadonlyMap<string, number> | undefined) =>
    Object.fromEntries(makers ?? []);

  it('says who has how many, for each number of players', () => {
    const makers = bagMakers(
      [tb('a', 7, 'josh'), tb('b', 7, 'josh'), tb('c', 7, 'nick'), tb('d', 9, 'mia')],
      'trouble-brewing',
    );
    expect(asObject(makers.get(7))).toEqual({ josh: 2, nick: 1 });
    expect(asObject(makers.get(9))).toEqual({ mia: 1 });
    expect(makers.get(8)).toBeUndefined();
  });

  it('keeps each script separate', () => {
    const other = { ...tb('a', 7, 'josh'), scriptId: 'bad-moon-rising' };
    expect(bagMakers([other], 'trouble-brewing').size).toBe(0);
    expect(asObject(bagMakers([other], 'bad-moon-rising').get(7))).toEqual({ josh: 1 });
  });

  it("doesn't count a bag that's in a game, or one that has no owner", () => {
    const inGame = { ...tb('a', 7, 'josh'), usedBy: 'game-1' };
    expect(bagMakers([inGame, tb('old', 7, null)], 'trouble-brewing').size).toBe(0);
  });

  it('says nothing about what is in a bag', () => {
    const shown = JSON.stringify([...bagMakers([tb('a', 7, 'josh')], 'trouble-brewing')]);
    expect(shown).not.toContain('imp');
  });
});

describe('saving prepared bags', () => {
  beforeEach(() => usePreparedBags.setState({ bags: [] }));

  it('retains the Storm Catcher choice, accepts older bags and rejects off-sheet and evil choices', () => {
    const old = { ...bag('old', 'josh'), storytellerCharacters: ['stormcatcher'] };
    expect(preparedBagSchema.safeParse(old).success).toBe(true);
    for (const stormCatcher of ['imp', 'judge', 'sage', 'missing']) {
      expect(preparedBagSchema.safeParse({ ...old, stormCatcher }).success).toBe(false);
    }
    const contents = {
      ...CONTENTS,
      storytellerCharacters: ['stormcatcher'],
      stormCatcher: 'empath',
    };
    usePreparedBags.getState().save('trouble-brewing', contents, 'josh');
    const saved = preparedBagSchema.parse(usePreparedBags.getState().bags?.[0]);
    expect(saved.stormCatcher).toBe('empath');
    expect(preparedBagSchema.safeParse({ ...saved, storytellerCharacters: [] }).success).toBe(
      false,
    );
  });

  it('a new bag belongs to whoever prepared it', () => {
    usePreparedBags.getState().save('trouble-brewing', CONTENTS, 'josh');
    expect(usePreparedBags.getState().bags?.[0]?.preparedBy).toBe('josh');
  });

  it('changing a bag leaves it with whoever prepared it', () => {
    usePreparedBags.setState({ bags: [bag('a', 'josh')] });
    usePreparedBags.getState().save('trouble-brewing', CONTENTS, 'nick', 'a');
    expect(usePreparedBags.getState().bags?.[0]?.preparedBy).toBe('josh');
  });

  it('taking someone off the list takes only their bags', () => {
    usePreparedBags.setState({ bags: [bag('a', 'josh'), bag('b', 'nick'), bag('c', 'josh')] });
    usePreparedBags.getState().removeAllBy('josh');
    expect(usePreparedBags.getState().bags?.map((b) => b.id)).toEqual(['b']);
  });
});

describe('prepared bags saved before they had bluffs', () => {
  it('load with none, and anything odd in their place is ignored', () => {
    const old: Record<string, unknown> = { ...bag('b1', 'josh') };
    delete old.bluffs;
    expect(preparedBagSchema.parse(old).bluffs).toEqual([]);
    expect(preparedBagSchema.parse({ ...old, bluffs: 'saint' }).bluffs).toEqual([]);
    expect(preparedBagSchema.parse({ ...old, bluffs: ['saint', 'mayor'] }).bluffs).toEqual([
      'saint',
      'mayor',
    ]);
  });
});

describe('using a prepared bag', () => {
  const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'virgin'];
  const seven = (id: string): PreparedBag => ({ ...bag(id, 'josh'), characterIds: SEVEN });
  const seats: SeatSpec[] = SEVEN.map((c, i) => [`P${i}`, c]);
  const picked = (bagId: string): GameEvent[] => [
    { type: 'BagChosen', characterIds: SEVEN, drunkBelieves: null, pinned: [] },
    { type: 'PreparedBagChosen', bagId },
  ];
  const usedBy = (id: string) => usePreparedBags.getState().bags?.find((b) => b.id === id)?.usedBy;
  beforeEach(() => usePreparedBags.setState({ bags: [seven('a'), seven('b')] }));

  it("picking one doesn't use it up: starting the game does", () => {
    const state = buildGame(seats, picked('a'));
    expect(usedBy('a')).toBeNull();
    expect(bagForGame(usePreparedBags.getState().bags, state)?.id).toBe('a');
    usePreparedBags.getState().startedWith(state);
    expect(usedBy('a')).toBe('test');
    expect(usedBy('b')).toBeNull();
  });

  it('changing the characters after picking it means it was not used after all', () => {
    const state = buildGame(seats, [
      ...picked('a'),
      {
        type: 'BagChosen',
        characterIds: [...SEVEN.slice(0, 6), 'mayor'],
        drunkBelieves: null,
        pinned: [],
      },
    ]);
    expect(state.preparedBagId).toBeNull();
    usePreparedBags.getState().startedWith(state);
    expect(usedBy('a')).toBeNull();
  });

  it('a game set up without one uses none', () => {
    const state = buildGame(seats, [
      { type: 'BagChosen', characterIds: SEVEN, drunkBelieves: null, pinned: [] },
    ]);
    usePreparedBags.getState().startedWith(state);
    expect([usedBy('a'), usedBy('b')]).toEqual([null, null]);
  });
});
