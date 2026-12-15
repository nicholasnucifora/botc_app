import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncDoc, SyncResponse } from '../../server/protocol';
import { replay } from '../engine/reducer';
import { seatedPlayers } from '../engine/selectors/players';
import { newGame } from './gameLog';
import type { KnownHost } from './hosts';
import { matchPlayers, planLegacyMove } from './otherHost';
import { dbNameFor, LEGACY_DB_NAME, LocalStore, type Friend } from './persistence/db';
import type { SavedGame } from './persistence/saveFormat';

/**
 * A phone that was used before hosts existed, opening a host that already has players: its games
 * go in with the same people, not a second copy of each of them.
 */

const at = '2026-10-27T09:00:00.000Z';
const friend = (id: string, name: string, extra: Partial<Friend> = {}): Friend => ({
  id,
  name,
  active: true,
  addedAt: at,
  ...extra,
});

/** A game from before hosts: the players came from this phone's list. */
function oldGame(id: string, seats: Array<[name: string, rosterId: string | null]>): SavedGame {
  return newGame(
    id,
    'trouble-brewing',
    at,
    seats.map(([name, rosterId], seatIndex) => ({
      type: 'PlayerSeated',
      playerId: `p${seatIndex}`,
      name,
      rosterId,
      seatIndex,
    })),
  );
}

const seatsOf = (game: SavedGame | undefined) =>
  seatedPlayers(replay(game!.events.map((e) => e.event))).map((p) => [p.name, p.rosterId]);

let run = 0;
let legacy: LocalStore;
let target: LocalStore;
let hostId: string;

beforeEach(() => {
  hostId = `host-${++run}`;
  legacy = new LocalStore(`${LEGACY_DB_NAME}-test-${run}`);
  target = new LocalStore(dbNameFor(hostId));
});
afterEach(() => {
  legacy.close();
  target.close();
  vi.unstubAllGlobals();
});

describe("matching this phone's older players with a host's", () => {
  it('goes by name, however it was typed', () => {
    const { matched, joining } = matchPlayers(
      [friend('a', 'ben '), friend('b', 'Cat'), friend('c', 'Eve')],
      [friend('x', 'Ben'), friend('y', 'cat'), friend('z', 'Dan')],
    );
    expect([...matched].map(([id, f]) => [id, f.id])).toEqual([
      ['a', 'x'],
      ['b', 'y'],
    ]);
    expect(joining.map((f) => f.id)).toEqual(['c']);
  });

  it("leaves a name that's on either list twice: it isn't clear who's who", () => {
    const { matched, joining } = matchPlayers(
      [friend('a', 'Sam'), friend('b', 'Jo'), friend('c', 'Jo')],
      [friend('x', 'Sam'), friend('y', 'Sam'), friend('z', 'Jo')],
    );
    expect(matched.size).toBe(0);
    expect(joining.map((f) => f.id)).toEqual(['a', 'b', 'c']);
  });
});

describe("bringing this phone's older things into a host with players", () => {
  async function setUp() {
    await legacy.putFriend(friend('old-ben', 'ben'));
    await legacy.putFriend(friend('old-eve', 'Eve'));
    await legacy.putGame(
      oldGame('g1', [
        ['ben', 'old-ben'],
        ['Eve', 'old-eve'],
        ['Walk-in', null],
      ]),
    );
    await legacy.putPreparedBag({
      id: 'bag1',
      scriptId: 'trouble-brewing',
      playerCount: 5,
      characterIds: ['imp', 'poisoner', 'chef', 'empath', 'monk'],
      drunkBelieves: null,
      storytellerCharacters: [],
      bluffs: [],
      redHerring: null,
      createdAt: at,
      usedBy: null,
      preparedBy: null,
    });
    // The host's list, as this device's copy of it has just been brought up to date.
    await target.putFriend(friend('ben', 'Ben', { photo: 'data:image/jpeg;base64,AAAA' }));
    await target.putFriend(friend('nick', 'Nick', { active: false }));
    const match = matchPlayers(await legacy.listFriends(), await target.listFriends());
    // Whatever was waiting to go up already doesn't count.
    await target.markSent(await target.pending(50, 1e9), []);
    return match;
  }

  it('puts their games in with the same people, and adds only those who are new', async () => {
    const match = await setUp();
    await target.bringFrom(legacy, match, { id: null, name: 'Nick' });
    expect(seatsOf(await target.getGame('g1'))).toEqual([
      ['Ben', 'ben'],
      ['Eve', 'old-eve'],
      ['Walk-in', null],
    ]);
    const list = await target.listFriends();
    expect(list.map((f) => f.name).sort()).toEqual(['Ben', 'Eve', 'Nick']);
    // The host's Ben is left as he was; Eve joins the list but isn't marked as coming.
    expect(list.find((f) => f.id === 'ben')).toMatchObject({
      photo: 'data:image/jpeg;base64,AAAA',
    });
    expect(list.find((f) => f.id === 'old-eve')).toMatchObject({ active: false });
  });

  it("gives a bag from before bags had owners to whoever was Storyteller, from the host's list", async () => {
    const match = await setUp();
    await target.bringFrom(legacy, match, { id: null, name: 'nick' });
    expect((await target.listPreparedBags())[0]).toMatchObject({ preparedBy: 'nick' });
  });

  it('adds the Storyteller to the list if they were on neither (not as coming)', async () => {
    const match = await setUp();
    await target.bringFrom(legacy, match, { id: null, name: 'Ana' });
    const ana = (await target.listFriends()).find((f) => f.name === 'Ana');
    expect(ana).toMatchObject({ active: false });
    expect((await target.listPreparedBags())[0]).toMatchObject({ preparedBy: ana!.id });
  });

  it("backs up what's brought in, and leaves the host's settings alone", async () => {
    const match = await setUp();
    await target.bringFrom(legacy, match, { id: null, name: 'Nick' });
    const sent = (await target.pending(50, 1e9)).map((d) => `${d.kind}:${d.id}`).sort();
    expect(sent).toEqual(['bag:bag1', 'friend:old-eve', 'game:g1']);
  });

  it("leaves the phone's own copy as it was, as a safety net", async () => {
    const match = await setUp();
    await target.bringFrom(legacy, match, { id: null, name: 'Nick' });
    expect(seatsOf(await legacy.getGame('g1'))[0]).toEqual(['ben', 'old-ben']);
    expect(await legacy.listFriends()).toHaveLength(2);
  });
});

describe('finding out who is on a host already', () => {
  it("brings this device's copy of the host up to date, then matches by name", async () => {
    const legacyStore = new LocalStore(LEGACY_DB_NAME);
    await legacyStore.putFriend(friend('old-ben', 'Ben'));
    await legacyStore.putFriend(friend('old-zed', 'Zed'));
    legacyStore.close();
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
      removeItem: (key: string) => void saved.delete(key),
    });
    const doc = (f: Friend): SyncDoc => ({
      kind: 'friend',
      id: f.id,
      updatedAt: at,
      deleted: false,
      data: JSON.stringify(f),
    });
    const replies: Array<Partial<SyncResponse>> = [
      { changes: [doc(friend('ben', 'Ben')), doc(friend('cat', 'Cat'))], cursor: 2 },
    ];
    vi.stubGlobal('fetch', () => {
      const reply: SyncResponse = { changes: [], cursor: 2, hasMore: false, rejected: [] };
      return Promise.resolve(new Response(JSON.stringify({ ...reply, ...replies.shift() })));
    });
    const host: KnownHost = { id: 'nicks-house', name: "Nick's house", hint: '', key: 'key' };
    const { matched, joining } = await planLegacyMove(host);
    expect([...matched].map(([id, f]) => [id, f.id])).toEqual([['old-ben', 'ben']]);
    expect(joining.map((f) => f.name)).toEqual(['Zed']);
    const copy = new LocalStore(dbNameFor(host.id));
    expect((await copy.listFriends()).map((f) => f.name).sort()).toEqual(['Ben', 'Cat']);
    copy.close();
  });
});
