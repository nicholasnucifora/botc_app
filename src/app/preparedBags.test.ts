import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameEvent } from '../engine/model/events';
import { buildGame, type SeatSpec } from '../engine/testing/builders';
import { deletePreparedBag, putPreparedBag, type PreparedBag } from './persistence/db';
import { bagsReady, bagsToOffer, usePreparedBags } from './preparedBags';

const SEVEN = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'slayer', 'virgin'];

const bag = (id: string, changes: Partial<PreparedBag> = {}): PreparedBag => ({
  id,
  scriptId: 'trouble-brewing',
  playerCount: 7,
  characterIds: SEVEN,
  drunkBelieves: null,
  storytellerCharacters: [],
  bluffs: ['saint', 'mayor', 'butler'],
  redHerring: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  usedBy: null,
  preparedBy: 'josh',
  ...changes,
});

const seats: SeatSpec[] = SEVEN.map((c, i) => [`P${i}`, c]);
const withBag = (characterIds: string[], ...more: GameEvent[]) =>
  buildGame(seats, [{ type: 'BagChosen', characterIds, drunkBelieves: null, pinned: [] }, ...more]);
const usedBy = (id: string) => usePreparedBags.getState().bags?.find((b) => b.id === id)?.usedBy;

describe('tidying up bags after games', () => {
  beforeEach(() => usePreparedBags.setState({ bags: [bag('a', { usedBy: 'g1' })] }));
  const { settle, release } = usePreparedBags.getState();
  const ids = () => usePreparedBags.getState().bags?.map((b) => b.id);

  it("leaves a bag alone when its game isn't one of this phone's", () => {
    // Another phone has just started a game with it, and the game hasn't got here yet.
    settle([]);
    expect(usedBy('a')).toBe('g1');
    settle([{ id: 'another', state: withBag(SEVEN) }]);
    expect(usedBy('a')).toBe('g1');
  });

  it('keeps a bag while its game is going, and removes it once that is over', () => {
    settle([{ id: 'g1', state: withBag(SEVEN) }]);
    expect(usedBy('a')).toBe('g1');
    const over = withBag(
      SEVEN,
      { type: 'NightStarted', night: 1 },
      { type: 'GameEnded', winner: 'good', reason: 'demon-dead' },
    );
    settle([{ id: 'g1', state: over }]);
    expect(ids()).toEqual([]);
  });

  it('frees a bag if its game went with other characters after all', () => {
    settle([{ id: 'g1', state: withBag([...SEVEN.slice(0, 6), 'mayor']) }]);
    expect(usedBy('a')).toBeNull();
  });

  it('frees a bag when its game is deleted, and only that one', async () => {
    usePreparedBags.setState({
      bags: [bag('a', { usedBy: 'g1' }), bag('b', { usedBy: 'g2' }), bag('c')],
    });
    await release('g1');
    expect(['a', 'b', 'c'].map(usedBy)).toEqual([null, 'g2', null]);
  });

  it("frees it even if the bags hadn't been needed yet", async () => {
    await putPreparedBag(bag('a', { usedBy: 'g1' }));
    usePreparedBags.setState({ bags: null });
    await release('g1');
    expect(usedBy('a')).toBeNull();
    await deletePreparedBag('a');
  });
});

describe('changing a bag', () => {
  const changed = { ...bag('a'), bluffs: ['saint', 'mayor', 'recluse'] };

  it('changes it in place', () => {
    usePreparedBags.setState({ bags: [bag('a')] });
    usePreparedBags.getState().save('trouble-brewing', changed, 'josh', 'a');
    expect(usePreparedBags.getState().bags).toEqual([changed]);
  });

  it('that a game started with in the meantime leaves that one alone', () => {
    // Josh had it open on his phone when Nick started a game with it on his.
    usePreparedBags.setState({ bags: [bag('a', { usedBy: 'g1' })] });
    usePreparedBags.getState().save('trouble-brewing', changed, 'josh', 'a');
    const bags = usePreparedBags.getState().bags!;
    expect(bags).toHaveLength(2);
    expect(bags.find((b) => b.id === 'a')).toEqual(bag('a', { usedBy: 'g1' }));
    const copy = bags.find((b) => b.id !== 'a')!;
    expect(copy).toMatchObject({ usedBy: null, preparedBy: 'josh', bluffs: changed.bluffs });
  });
});

describe('the bags a game could use', () => {
  const game = { scriptId: 'trouble-brewing', playerCount: 7, gameId: 'g1' };
  const idsOf = (offer: ReturnType<typeof bagsToOffer>) => ({
    own: offer.own.map((b) => b.id),
    others: offer.others.map((o) => [o.preparedBy, o.bags.map((b) => b.id)]),
    smaller: offer.smaller,
  });

  it("are the Storyteller's own and everyone else's, for this many players", () => {
    const bags = [
      bag('mine', { preparedBy: 'nick' }),
      bag('josh1'),
      bag('josh2', { createdAt: '2026-11-02T00:00:00.000Z' }),
      bag('snv', { scriptId: 'sects-and-violets' }),
      bag('nine', { playerCount: 9 }),
      bag('busy', { usedBy: 'g2' }),
      bag('ours', { preparedBy: 'mia', usedBy: 'g1' }),
      bag('ownerless', { preparedBy: null }),
    ];
    expect(idsOf(bagsToOffer(bags, 'nick', game))).toEqual({
      own: ['mine'],
      others: [
        ['josh', ['josh1', 'josh2']],
        ['mia', ['ours']],
      ],
      smaller: [],
    });
  });

  it("don't include the one it has already", () => {
    const bags = [bag('josh1'), bag('josh2')];
    expect(idsOf(bagsToOffer(bags, 'nick', { ...game, using: 'josh1' })).others).toEqual([
      ['josh', ['josh2']],
    ]);
    expect(idsOf(bagsToOffer([bag('josh1')], 'nick', { ...game, using: 'josh1' })).others).toEqual(
      [],
    );
  });

  it('say which smaller ones Travellers would bring into reach', () => {
    const bags = [5, 6, 9, 11, 12].map((n) =>
      bag(`b${n}`, { playerCount: n, preparedBy: n === 9 ? 'nick' : 'josh' }),
    );
    // Up to 5 Travellers, whoever made the bag, and not one that's taken.
    expect(bagsToOffer(bags, 'nick', { ...game, playerCount: 11 }).smaller).toEqual([6, 9]);
    bags[1]!.usedBy = 'g2';
    expect(bagsToOffer(bags, 'nick', { ...game, playerCount: 11 }).smaller).toEqual([9]);
  });
});

describe('how many bags are ready', () => {
  it("counts everyone's for the script, but not ones in a game", () => {
    const bags = [
      bag('a'),
      bag('b', { preparedBy: 'nick', playerCount: 9 }),
      bag('c', { usedBy: 'g1' }),
      bag('d', { scriptId: 'sects-and-violets' }),
      bag('e', { preparedBy: null }),
    ];
    expect(bagsReady(bags, 'trouble-brewing')).toBe(2);
    expect(bagsReady(bags, 'bad-moon-rising')).toBe(0);
    expect(bagsReady(null, 'trouble-brewing')).toBe(0);
  });
});
