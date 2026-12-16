import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { finishedGame } from '../src/app/gameLog';
import { moveGame, type Move } from '../src/app/moveGame';
import { LocalStore, type Friend } from '../src/app/persistence/db';
import type { SavedGame } from '../src/app/persistence/saveFormat';
import { ApiError, syncNow } from '../src/app/sync';
import { TROUBLE_BREWING } from '../src/data/scripts';
import { placesIn, STORYTELLER } from '../src/engine/history/people';
import { replay } from '../src/engine/reducer';
import { randomGame } from '../src/engine/testing/randomGame';
import { handleApi, type D1Like } from './api';
import type { SyncRequest, SyncResponse } from './protocol';
import { sqliteD1 } from './testing/sqliteD1';

/** Two hosts on the real server code, and devices using each. */
interface Host {
  id: string;
  key: string;
}

let server: D1Like;
let online: boolean;
let wrong: Host;
let right: Host;
let run = 0;
const open: LocalStore[] = [];

async function post<T>(path: string, body: unknown, key = ''): Promise<T> {
  if (!online) throw new TypeError('Failed to fetch');
  const res = await handleApi(
    new Request(`https://example.test/api/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    }),
    server,
  );
  if (!res.ok) throw new ApiError(res.status, 'refused');
  return (await res.json()) as T;
}

async function createHost(name: string): Promise<Host> {
  const { host, key } = await post<{ host: { id: string }; key: string }>('hosts', {
    name,
    password: 'fluffy',
    hint: 'The dog?',
  });
  return { id: host.id, key };
}

const sendTo = (host: Host) => (request: SyncRequest) =>
  post<SyncResponse>(`hosts/${host.id}/sync`, request, host.key);

/** A device using a host: what it has after syncing. */
function device(host: Host) {
  const store = new LocalStore(`move-${++run}`);
  open.push(store);
  return {
    store,
    sync: () => syncNow(store, sendTo(host)),
    games: async () => {
      await syncNow(store, sendTo(host));
      return (await store.listGames()).map((g) => g.id).sort();
    },
    people: async () => {
      await syncNow(store, sendTo(host));
      return (await store.listFriends()).map((f) => f.name).sort();
    },
  };
}

const friend = (id: string, name: string, more: Partial<Friend> = {}): Friend => ({
  id,
  name,
  active: false,
  addedAt: '2026-11-01T00:00:00.000Z',
  ...more,
});

/** A finished game of five, played last week with people on the wrong host's list. */
function played(id: string): SavedGame {
  const log = randomGame(TROUBLE_BREWING, 5, 4).map((l) => ({
    ...l,
    at: '2026-12-07T09:00:00.000Z',
    event:
      l.event.type === 'PlayerSeated'
        ? { ...l.event, rosterId: `wrong-${l.event.playerId}` }
        : l.event.type === 'GameCreated'
          ? { ...l.event, gameId: id }
          : l.event,
  }));
  const at = '2026-12-07T09:00:00.000Z';
  return {
    formatVersion: 1,
    id,
    scriptId: TROUBLE_BREWING.id,
    createdAt: at,
    updatedAt: at,
    events: [
      log[0]!,
      {
        seq: 1,
        action: 1,
        at,
        event: { type: 'StorytellerSet', rosterId: 'wrong-pip', name: 'Pip' },
      },
      ...log.slice(1),
    ],
  };
}

/** Everyone found on the right host's list, by the same name. */
const move = (game: SavedGame, more: Partial<Move> = {}): Move => ({
  game,
  found: new Map(
    placesIn(replay(game.events.map((e) => e.event))).map(({ key, person: { name } }) => [
      key,
      { name, rosterId: `right-${name.toLowerCase()}` },
    ]),
  ),
  joining: [],
  ...more,
});

beforeEach(async () => {
  server = sqliteD1();
  online = true;
  wrong = await createHost('Wrong');
  right = await createHost('Right');
});

afterEach(() => {
  for (const store of open.splice(0)) store.close();
});

describe('moving a game to another host', () => {
  it('takes it from every device using the one, to every device using the other', async () => {
    const [here, alsoHere, there] = [device(wrong), device(wrong), device(right)];
    const game = played('g1');
    await here.store.putGame(game);
    await here.store.putGame(played('stays'));
    await here.sync();
    expect(await alsoHere.games()).toEqual(['g1', 'stays']);
    expect(await there.games()).toEqual([]);

    await moveGame(move(game), here.store, sendTo(right));
    expect(await here.games()).toEqual(['stays']);
    expect(await alsoHere.games()).toEqual(['stays']);
    expect(await there.games()).toEqual(['g1']);
  });

  it('is the same game there, with their people in it', async () => {
    const [here, there] = [device(wrong), device(right)];
    const game = played('g1');
    await here.store.putGame(game);
    await moveGame(move(game), here.store, sendTo(right));
    await there.sync();

    const moved = (await there.store.getGame('g1'))!;
    expect(moved).toMatchObject({ createdAt: game.createdAt, updatedAt: game.updatedAt });
    const was = finishedGame(game)!;
    expect(was.storyteller).toEqual({ rosterId: 'wrong-pip', name: 'Pip' });
    expect(finishedGame(moved)).toEqual({
      ...was,
      storyteller: { rosterId: 'right-pip', name: 'Pip' },
      players: was.players.map((p) => ({ ...p, rosterId: `right-${p.name.toLowerCase()}` })),
    });
    expect(replay(moved.events.map((e) => e.event)).storyteller).toEqual({
      rosterId: 'right-pip',
      name: 'Pip',
    });
  });

  it("adds people who weren't on that list yet, without saying they're coming next time", async () => {
    const [here, there] = [device(wrong), device(right)];
    await there.store.putFriend(friend('right-ann', 'Ann', { active: true }));
    await there.sync();
    const game = played('g1');
    await here.store.putGame(game);
    // More than fit in one go.
    const joining = Array.from({ length: 25 }, (_, i) =>
      friend(`right-${i}`, `New ${i}`, { photo: 'data:image/jpeg;base64,AAAA' }),
    );
    await moveGame(move(game, { joining }), here.store, sendTo(right));
    expect(await there.games()).toEqual(['g1']);
    const people = await there.store.listFriends();
    expect(people).toHaveLength(26);
    expect(people.filter((f) => f.active).map((f) => f.name)).toEqual(['Ann']);
    expect(people.find((f) => f.name === 'New 24')).toEqual(joining[24]);
  });

  it("without a connection, or with the wrong password, it's simply still here", async () => {
    const [here, there] = [device(wrong), device(right)];
    const game = played('g1');
    await here.store.putGame(game);
    await here.sync();

    online = false;
    await expect(moveGame(move(game), here.store, sendTo(right))).rejects.toThrow('Failed');
    online = true;
    const changed = { ...right, key: 'old' };
    await expect(moveGame(move(game), here.store, sendTo(changed))).rejects.toThrow('refused');

    expect(await here.games()).toEqual(['g1']);
    expect(await there.games()).toEqual([]);
  });

  it('can be moved back again, and moved again', async () => {
    const [here, alsoHere, there] = [device(wrong), device(wrong), device(right)];
    const game = played('g1');
    await here.store.putGame(game);
    const later = () => new Promise((resolve) => setTimeout(resolve, 5));
    const people = move(game);
    await moveGame(people, here.store, sendTo(right));
    expect(await there.games()).toEqual(['g1']);
    expect(await alsoHere.games()).toEqual([]);

    await later();
    const moved = (await there.store.getGame('g1'))!;
    await moveGame({ ...people, game: moved }, there.store, sendTo(wrong));
    expect(await here.games()).toEqual(['g1']);
    expect(await alsoHere.games()).toEqual(['g1']);
    expect(await there.games()).toEqual([]);

    await later();
    await moveGame({ ...people, game: moved }, here.store, sendTo(right));
    expect(await here.games()).toEqual([]);
    expect(await there.games()).toEqual(['g1']);
  });

  it("stays here if the other host's own version of it is newer", async () => {
    const [here, there] = [device(wrong), device(right)];
    const game = played('g1');
    await here.store.putGame(game);
    // A phone whose clock is ahead deleted it there.
    await post(
      `hosts/${right.id}/sync`,
      {
        device: 'fast-clock',
        since: 0,
        changes: [
          {
            kind: 'game',
            id: 'g1',
            updatedAt: '2099-01-01T00:00:00.000Z',
            deleted: true,
            data: null,
          },
        ],
      },
      right.key,
    );
    await expect(moveGame(move(game), here.store, sendTo(right))).rejects.toThrow('newer copy');
    expect(await here.games()).toEqual(['g1']);
    expect(await there.games()).toEqual([]);
  });

  it('anyone just looking without the password sees it there, and not here', async () => {
    const here = device(wrong);
    const game = played('g1');
    await here.store.putGame(game);
    await here.sync();
    const seen = async (host: Host) => {
      const { changes } = await post<SyncResponse>(`hosts/${host.id}/view`, { since: 0 });
      return changes.filter((c) => c.kind === 'game' && !c.deleted).map((c) => c.id);
    };
    expect(await seen(wrong)).toEqual(['g1']);
    await moveGame(move(game), here.store, sendTo(right));
    await here.sync();
    expect(await seen(wrong)).toEqual([]);
    expect(await seen(right)).toEqual(['g1']);
  });

  it('takes the Storyteller along with everyone else', () => {
    expect([...move(played('g1')).found.keys()]).toContain(STORYTELLER);
  });
});
