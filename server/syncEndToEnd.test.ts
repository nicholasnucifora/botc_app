import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendAction, newGame } from '../src/app/gameLog';
import { LocalStore, type Friend, type PreparedBag } from '../src/app/persistence/db';
import { ApiError, lookingSync, Syncer, type SyncStatus } from '../src/app/sync';
import { handleApi, type D1Like } from './api';
import type { SyncRequest, SyncResponse } from './protocol';
import { sqliteD1 } from './testing/sqliteD1';

/** Devices and the real server code, talking through a pretend connection. */
let server: D1Like;
let hostId: string;
let key: string;
let run = 0;
const devices: Device[] = [];

interface Device {
  store: LocalStore;
  syncer: Syncer;
  online: boolean;
  key: string;
  status: SyncStatus | null;
  /** Everything it's reported, in order. */
  states: string[];
  applied: number;
}

function device(name: string): Device {
  const dbName = `${name}-${++run}`;
  return attach(new LocalStore(dbName));
}

function attach(store: LocalStore): Device {
  const states: string[] = [];
  const d: Device = { store, online: true, key, status: null, states, applied: 0 } as Device;
  d.syncer = new Syncer({
    store,
    send: async (request: SyncRequest) => {
      if (!d.online) throw new TypeError('Failed to fetch');
      const res = await handleApi(
        new Request(`https://example.test/api/hosts/${hostId}/sync`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${d.key}` },
          body: JSON.stringify(request),
        }),
        server,
      );
      if (!res.ok) throw new ApiError(res.status, 'refused');
      return (await res.json()) as SyncResponse;
    },
    onApplied: () => d.applied++,
    onStatus: (status) => {
      d.status = status;
      d.states.push(status.state);
    },
  });
  devices.push(d);
  return d;
}

const friend = (id: string, name = id): Friend => ({
  id,
  name,
  active: true,
  addedAt: '2026-11-01T00:00:00.000Z',
});

const bag = (id: string, preparedBy: string | null = 'f1'): PreparedBag => ({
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

const game = (id: string, at = '2026-11-01T10:00:00.000Z') => newGame(id, 'trouble-brewing', at);

const friendNames = async (d: Device) => (await d.store.listFriends()).map((f) => f.name).sort();
const gameIds = async (d: Device) => (await d.store.listGames()).map((g) => g.id).sort();
const syncAll = async (...list: Device[]) => {
  for (const d of list) await d.syncer.run();
};

beforeEach(async () => {
  server = sqliteD1();
  const res = await handleApi(
    new Request('https://example.test/api/hosts', {
      method: 'POST',
      body: JSON.stringify({ name: 'Nick', password: 'fluffy', hint: 'The dog?' }),
    }),
    server,
  );
  const created = (await res.json()) as { host: { id: string }; key: string };
  hostId = created.host.id;
  key = created.key;
});

afterEach(() => {
  for (const d of devices.splice(0)) {
    d.syncer.stop();
    d.store.close();
  }
});

describe('backing up and sharing between devices', () => {
  it('everything saved on one device reaches another', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putGame(game('g1'));
    await phone.store.putFriend(friend('f1', 'Mia'));
    await phone.store.putPreparedBag(bag('b1'));
    await phone.store.saveSettings({ storytellerName: 'Nick' });
    await syncAll(phone, laptop);

    expect(phone.status).toMatchObject({ state: 'idle', pending: 0 });
    expect(await gameIds(laptop)).toEqual(['g1']);
    expect(await friendNames(laptop)).toEqual(['Mia']);
    expect((await laptop.store.listPreparedBags()).map((b) => b.id)).toEqual(['b1']);
    expect(laptop.applied).toBe(1);
  });

  it('shares sheets and their bags with this host, preserving independent offline edits and old games', async () => {
    const phone = device('phone'),
      laptop = device('laptop');
    const first = {
      id: 'custom-' + '1'.repeat(32),
      name: 'Moon',
      characterIds: ['empath', 'sage', 'gambler', 'poisoner', 'imp'],
    };
    const second = { ...first, id: 'custom-' + '2'.repeat(32), name: 'Violet' };
    await phone.store.putScript({ ...first, archived: false });
    await phone.store.putGame(newGame('moon', first, '2026-11-01T10:00:00.000Z'));
    await phone.store.putPreparedBag({
      ...bag('moonbag'),
      playerCount: 5,
      characterIds: first.characterIds,
      scriptId: first.id,
      customScript: first,
    });
    await laptop.store.putScript({ ...second, archived: false });
    await syncAll(phone, laptop, phone);
    expect((await phone.store.listScripts()).map((s) => s.name)).toEqual(['Moon', 'Violet']);
    expect((await laptop.store.listPreparedBags())[0]?.customScript).toEqual(first);
    await laptop.store.putScript({ ...first, archived: true });
    await syncAll(laptop, phone);
    expect((await phone.store.listScripts())[0]?.archived).toBe(true);
    expect((await laptop.store.listGames())[0]?.game?.events[0]?.event).toMatchObject({
      customScript: first,
    });
    expect(await device('unconnected').store.listScripts()).toEqual([]);
  });

  it('syncs unavailable imports and the author to this host without changing the character list', async () => {
    const phone = device('phone'),
      laptop = device('laptop');
    const draft = {
      id: 'custom-' + 'b'.repeat(32),
      name: 'Pending',
      author: 'Storyteller',
      characterIds: ['chef', 'imp', 'new-role'],
      imported: true as const,
      archived: false,
    };
    await phone.store.putScript(draft);
    await syncAll(phone, laptop);
    const addedAt = (await phone.store.listScripts())[0]?.addedAt;
    expect(addedAt).toBeTruthy();
    expect(await laptop.store.listScripts()).toEqual([{ ...draft, addedAt }]);
    expect(await device('unconnected').store.listScripts()).toEqual([]);
    await laptop.store.putScript({ ...draft, archived: true });
    await syncAll(laptop, phone);
    expect(await phone.store.listScripts()).toEqual([{ ...draft, addedAt, archived: true }]);
  });

  it('shares the order sheets were added, including across archiving and restoring', async () => {
    const phone = device('phone'),
      laptop = device('laptop');
    const base = {
      id: 'custom-' + '1'.repeat(32),
      name: 'Zulu',
      archived: false,
      characterIds: ['empath', 'sage', 'gambler', 'poisoner', 'imp'],
    };
    await phone.store.putScript(base);
    await phone.store.putScript({ ...base, name: 'Alpha', id: 'custom-' + '2'.repeat(32) });
    await syncAll(phone, laptop);
    await laptop.store.putScript({ ...base, archived: true });
    await laptop.store.putScript(base);
    await syncAll(laptop, phone);
    for (const d of [laptop, phone])
      expect((await d.store.listScripts()).map((s) => s.name)).toEqual(['Zulu', 'Alpha']);
  });

  it('checks and creates atomically across tabs, including unfinished setup and legacy duplicates', async () => {
    const dbName = 'tabs-' + ++run;
    const a = attach(new LocalStore(dbName)),
      b = attach(new LocalStore(dbName));
    const results = await Promise.all([a.store.startGame(game('a')), b.store.startGame(game('b'))]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const [id] = await gameIds(a);
    await a.store.putGame(game('older'));
    await b.store.deleteGame(id!);
    expect(await a.store.startGame(game('tooSoon'))).toBe(false);
    expect(await gameIds(a)).toEqual(['older']);
    await b.store.deleteGame('older');
    expect(await a.store.startGame(game('next'))).toBe(true);
    await expect(b.store.putGame(game('older'), true)).rejects.toThrow('no longer here');
    expect(await gameIds(b)).toEqual(['next']);
    expect(await device('localOnly').store.startGame(game('elsewhere'))).toBe(true);
  });
  it('lets only one connected phone begin a new setup at a location and still accepts bags', async () => {
    const phone = device('phone'),
      laptop = device('laptop');
    expect(await phone.store.startGame(game('first'))).toBe(true);
    expect(await laptop.store.startGame(game('second'))).toBe(true);
    await laptop.store.putPreparedBag(bag('later'));
    const result = laptop.store.checkStart('second');
    await syncAll(phone, laptop, phone);
    expect(await result).toBe(false);
    for (const d of [phone, laptop]) {
      expect(await gameIds(d)).toEqual(['first']);
      expect(await d.store.startGame(game('third'))).toBe(false);
      expect(await d.store.pendingCount()).toBe(0);
      expect(await d.store.listPreparedBags()).toHaveLength(1);
    }
    await phone.store.putGame(
      appendAction(
        game('first'),
        [{ type: 'GameEnded', winner: 'good', reason: 'Over' }],
        '2026-11-01T10:30:00.000Z',
      ),
    );
    expect(await phone.store.startGame(game('next', '2026-11-01T10:31:00.000Z'))).toBe(true);
    await syncAll(phone, laptop);
    expect(await gameIds(laptop)).toEqual(['first', 'next']);
    await phone.store.deleteGame('next');
    expect(await phone.store.startGame(game('again'))).toBe(true);
    await syncAll(phone, laptop);
    expect(await gameIds(laptop)).toEqual(['again', 'first']);
  });

  it('recognises a repeated start request after a lost response', async () => {
    const phone = device('phone');
    await phone.store.startGame(game('retry'));
    const changes = await phone.store.pending(20, 100000);
    const request = () =>
      handleApi(
        new Request(`https://example.test/api/hosts/${hostId}/sync`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}` },
          body: JSON.stringify({ device: 'phone', since: 0, changes }),
        }),
        server,
      );
    expect((await request()).ok).toBe(true);
    const retry = await request();
    expect(retry.ok).toBe(true);
    expect(await retry.json()).not.toHaveProperty('blockedStarts');
    await phone.syncer.run();
    expect(await gameIds(phone)).toEqual(['retry']);
    expect(await phone.store.pendingCount()).toEqual(0);
  });

  it('never discards play recorded after an offline start', async () => {
    const phone = device('phone');
    await phone.store.startGame(game('existing'));
    const sent = await phone.store.pending(20, 100000);
    await phone.store.putGame(
      appendAction(
        game('existing'),
        [{ type: 'NightStarted', night: 1 }],
        '2026-11-01T10:31:00.000Z',
      ),
    );
    expect(await phone.store.rejectStarts(sent, ['existing'])).toEqual([]);
    expect(await gameIds(phone)).toEqual(['existing']);
    await phone.syncer.run();
    expect(await gameIds(device('localOnly'))).toEqual([]);
  });

  it('a prepared bag keeps who made it on other devices', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putPreparedBag(bag('josh-bag', 'josh'));
    await syncAll(phone, laptop);
    expect((await laptop.store.listPreparedBags())[0]?.preparedBy).toBe('josh');
  });

  it('a game from another device is marked, until this device plays on', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putGame(game('g1'));
    await syncAll(phone, laptop);
    expect(await laptop.store.remoteGameIds()).toEqual(new Set(['g1']));
    expect(await phone.store.remoteGameIds()).toEqual(new Set());

    const played = appendAction(
      game('g1'),
      [{ type: 'NightStarted', night: 1 }],
      '2026-11-01T11:00:00.000Z',
    );
    await laptop.store.putGame(played);
    expect(await laptop.store.remoteGameIds()).toEqual(new Set());
    await syncAll(laptop, phone);
    expect(await phone.store.remoteGameIds()).toEqual(new Set(['g1']));
    expect((await phone.store.getGame('g1'))?.updatedAt).toBe('2026-11-01T11:00:00.000Z');
  });

  it('with no connection, nothing is lost: it all goes when the connection is back', async () => {
    const dbName = `phone-${++run}`;
    const phone = attach(new LocalStore(dbName));
    const laptop = device('laptop');
    phone.online = false;
    await phone.store.putGame(game('g1'));
    await phone.store.putFriend(friend('f1', 'Mia'));
    await phone.syncer.run();
    await phone.syncer.run();
    expect(phone.status).toMatchObject({ state: 'offline', pending: 2 });
    phone.syncer.stop();
    expect(await gameIds(phone)).toEqual(['g1']);

    // The phone is switched off and on, and only then gets signal.
    phone.store.close();
    const restarted = attach(new LocalStore(dbName));
    await restarted.syncer.run();
    expect(restarted.status).toMatchObject({ state: 'idle', pending: 0 });
    await laptop.syncer.run();
    expect(await gameIds(laptop)).toEqual(['g1']);
    expect(await friendNames(laptop)).toEqual(['Mia']);
  });

  it("a blip in the connection isn't mentioned", async () => {
    const phone = device('phone');
    await phone.syncer.run();
    phone.online = false;
    await phone.syncer.run();
    expect(phone.status?.state).toBe('syncing');
    phone.online = true;
    await phone.syncer.run();
    expect(phone.status?.state).toBe('idle');
  });

  it('a problem stays on show until it is solved', async () => {
    const phone = device('phone');
    phone.online = false;
    await phone.syncer.run();
    await phone.syncer.run();
    expect(phone.status?.state).toBe('offline');

    phone.states.length = 0;
    await phone.syncer.run();
    expect(phone.states).toEqual(['offline']);

    phone.online = true;
    phone.states.length = 0;
    await phone.syncer.run();
    expect(phone.states).toEqual(['idle']);
  });

  it('deleting on one device deletes it on the others', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putGame(game('g1'));
    await phone.store.putGame(game('g2'));
    await syncAll(phone, laptop);
    await laptop.store.deleteGame('g1');
    await syncAll(laptop, phone);
    expect(await gameIds(phone)).toEqual(['g2']);

    // A new device never sees it.
    const tablet = device('tablet');
    await tablet.syncer.run();
    expect(await gameIds(tablet)).toEqual(['g2']);
  });

  it('when two devices change the same thing, both end up with the latest', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putGame(game('g1'));
    await syncAll(phone, laptop);

    // Both offline, both play on: the phone's change is the later one.
    await laptop.store.putGame(
      appendAction(game('g1'), [{ type: 'NightStarted', night: 1 }], '2026-11-01T11:00:00.000Z'),
    );
    await phone.store.putGame(
      appendAction(game('g1'), [{ type: 'NightStarted', night: 1 }], '2026-11-01T12:00:00.000Z'),
    );
    await syncAll(phone, laptop, phone);
    for (const d of [phone, laptop]) {
      expect((await d.store.getGame('g1'))?.updatedAt).toBe('2026-11-01T12:00:00.000Z');
      expect(d.status).toMatchObject({ state: 'idle', pending: 0 });
    }
  });

  it('a change made while a sync is under way is not lost', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    await phone.store.putFriend(friend('f1', 'Mia'));

    // Rename her just as the first version is on its way to the server.
    const original = phone.store.pending.bind(phone.store);
    let renamed = false;
    phone.store.pending = async (...args) => {
      const docs = await original(...args);
      if (!renamed) {
        renamed = true;
        await new Promise((resolve) => setTimeout(resolve, 2));
        await phone.store.putFriend(friend('f1', 'Mia B'));
      }
      return docs;
    };
    await syncAll(phone, laptop);
    expect(await friendNames(laptop)).toEqual(['Mia B']);
  });

  it('moves a lot in several trips', async () => {
    const phone = device('phone');
    const laptop = device('laptop');
    for (let i = 0; i < 47; i++) await phone.store.putFriend(friend(`f${i}`));
    for (let i = 0; i < 25; i++) await phone.store.putGame(game(`g${i}`));
    await syncAll(phone, laptop);
    expect(await friendNames(laptop)).toHaveLength(47);
    expect(await gameIds(laptop)).toHaveLength(25);
    // Told once, when it's all in, so nothing works from half of it.
    expect(laptop.applied).toBe(1);
  });

  it('a device that lost its data gets it all back', async () => {
    const phone = device('phone');
    await phone.store.putGame(game('g1'));
    await phone.syncer.run();
    const replacement = device('phone-replacement');
    await replacement.syncer.run();
    expect(await gameIds(replacement)).toEqual(['g1']);
  });

  it('a changed password stops the sync, not the game', async () => {
    const phone = device('phone');
    await phone.store.putGame(game('g1'));
    await phone.syncer.run();

    const res = await handleApi(
      new Request(`https://example.test/api/hosts/${hostId}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${key}` },
        body: JSON.stringify({ password: 'rex' }),
      }),
      server,
    );
    const { key: newKey } = (await res.json()) as { key: string };

    await phone.store.putFriend(friend('f1', 'Mia'));
    await phone.syncer.run();
    expect(phone.status).toMatchObject({ state: 'locked', pending: 1 });
    expect(await friendNames(phone)).toEqual(['Mia']);

    phone.key = newKey;
    await phone.syncer.run();
    expect(phone.status).toMatchObject({ state: 'idle', pending: 0 });
  });

  it('a garbled change from elsewhere does no harm', async () => {
    const phone = device('phone');
    await phone.store.putFriend(friend('f1', 'Mia'));
    const applied = await phone.store.applyRemote(
      [
        {
          kind: 'friend',
          id: 'f1',
          updatedAt: '2030-01-01T00:00:00.000Z',
          deleted: false,
          data: 'not json',
        },
        {
          kind: 'friend',
          id: 'f2',
          updatedAt: '2030-01-01T00:00:00.000Z',
          deleted: false,
          data: '{"name":42}',
        },
        {
          kind: 'friend',
          id: 'f3',
          updatedAt: '2030-01-01T00:00:00.000Z',
          deleted: false,
          data: JSON.stringify({ ...friend('f3', 'Sam'), photo: 'https://example.test/track.png' }),
        },
      ],
      3,
    );
    expect(applied.friends).toBe(true);
    const friends = await phone.store.listFriends();
    // Mia's unreadable update is ignored; the bad row is hidden; the bad photo is dropped.
    expect(friends.map((f) => f.name).sort()).toEqual(['Mia', 'Sam']);
    expect(friends.find((f) => f.name === 'Sam')?.photo).toBeUndefined();
  });
});

describe('device-only games and older saves', () => {
  it('leaves local games, players and bags separate through the first backup of a new host', async () => {
    const local = new LocalStore(`local-${++run}`);
    await local.putGame(game('g1'));
    await local.putFriend(friend('local', 'Mia'));
    await local.putPreparedBag(bag('b1', 'local'));
    const phone = device('phone');
    await phone.store.putFriend(friend('host', 'Mia'));
    const laptop = device('laptop');
    await syncAll(phone, laptop);
    expect(await laptop.store.listFriends()).toEqual([friend('host', 'Mia')]);
    expect(await laptop.store.counts()).toEqual({ games: 0, friends: 1, bags: 0 });
    expect(await local.counts()).toEqual({ games: 1, friends: 1, bags: 1 });
    local.close();
  });

  it('the typed-in Storyteller joins the list, not playing, and gets the older bags', async () => {
    const phone = device('phone');
    await phone.store.putFriend(friend('mia', 'Mia'));
    await phone.store.putPreparedBag(bag('old', null));
    await phone.store.putPreparedBag(bag('josh-bag', 'josh'));

    const id = await phone.store.adoptStoryteller(' Nick ');

    const nick = (await phone.store.listFriends()).find((f) => f.id === id);
    expect(nick).toMatchObject({ name: 'Nick', active: false });
    const bags = await phone.store.listPreparedBags();
    expect(bags.find((b) => b.id === 'old')?.preparedBy).toBe(id);
    expect(bags.find((b) => b.id === 'josh-bag')?.preparedBy).toBe('josh');

    // It's all backed up, so other devices see the same.
    const laptop = device('laptop');
    await syncAll(phone, laptop);
    expect(await friendNames(laptop)).toEqual(['Mia', 'Nick']);
    expect((await laptop.store.listPreparedBags()).find((b) => b.id === 'old')?.preparedBy).toBe(
      id,
    );
  });

  it('the typed-in Storyteller is matched to the list, however they typed it', async () => {
    const phone = device('phone');
    await phone.store.putFriend(friend('n1', 'Nick'));
    expect(await phone.store.adoptStoryteller('nick')).toBe('n1');
    expect(await friendNames(phone)).toEqual(['Nick']);
    expect((await phone.store.listFriends())[0]?.active).toBe(true);
  });

  it('no typed-in Storyteller: nothing changes, and older bags stay hidden', async () => {
    const phone = device('phone');
    await phone.store.putPreparedBag(bag('old', null));
    expect(await phone.store.adoptStoryteller('  ')).toBeNull();
    expect(await friendNames(phone)).toEqual([]);
    expect((await phone.store.listPreparedBags())[0]?.preparedBy).toBeNull();
  });
});

describe('prepared bags from before they had owners', () => {
  it('a bag saved without one, or with a garbled one, belongs to nobody', async () => {
    const phone = device('phone');
    await syncAll(phone);
    // Left out of the saved row, as it was for bags made back then.
    const old = { ...bag('old'), preparedBy: undefined };
    const send = async (id: string, row: unknown) => {
      await handleApi(
        new Request(`https://example.test/api/hosts/${hostId}/sync`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            device: 'other',
            since: 0,
            changes: [
              {
                kind: 'bag',
                id,
                updatedAt: '2026-11-02T00:00:00.000Z',
                deleted: false,
                data: JSON.stringify(row),
              },
            ],
          }),
        }),
        server,
      );
    };
    await send('old', old);
    await send('garbled', { ...old, id: 'garbled', preparedBy: 42 });
    await phone.syncer.run();
    const bags = await phone.store.listPreparedBags();
    expect(bags.map((b) => [b.id, b.preparedBy]).sort()).toEqual([
      ['garbled', null],
      ['old', null],
    ]);
  });
});

describe('looking at a host without its password', () => {
  /** A device that only looks: it fetches what anyone may see, and sends only RSVPs and photos. */
  function viewer(name: string): Device {
    const store = new LocalStore(`${name}-${++run}`);
    const d = {
      store,
      online: true,
      key: '',
      status: null,
      states: [],
      applied: 0,
    } as unknown as Device;
    d.syncer = new Syncer({
      store,
      send: (request: SyncRequest) =>
        lookingSync(request, {
          players: async (body) => {
            const res = await handleApi(
              new Request(`https://example.test/api/hosts/${hostId}/players`, {
                method: 'POST',
                body: JSON.stringify(body),
              }),
              server,
            );
            if (!res.ok) throw new ApiError(res.status, 'refused');
          },
          view: async (since) => {
            const res = await handleApi(
              new Request(`https://example.test/api/hosts/${hostId}/view`, {
                method: 'POST',
                body: JSON.stringify({ since }),
              }),
              server,
            );
            if (!res.ok) throw new ApiError(res.status, 'refused');
            return (await res.json()) as SyncResponse;
          },
        }),
      onApplied: () => d.applied++,
      onStatus: (status) => {
        d.status = status;
      },
    });
    devices.push(d);
    return d;
  }
  const finished = (id: string) =>
    appendAction(
      game(id),
      [{ type: 'GameEnded', winner: 'good', reason: 'The Demon died.' }],
      '2026-11-01T11:00:00.000Z',
    );

  it('refuses a retrospective decision on an unfinished game or for a missing player', async () => {
    const phone = device('phone');
    const playing = game('in-progress');
    const done = finished('ended');
    await phone.store.putGame(playing);
    await phone.store.putGame(done);
    await expect(
      phone.store.setPastMvp(playing, { type: 'MvpSet', playerId: null, declined: true }),
    ).rejects.toThrow(/in progress/);
    await expect(
      phone.store.setPastMvp(done, { type: 'MvpSet', playerId: 'absent' }),
    ).rejects.toThrow(/unknown player/);
    expect(await phone.store.getGame(playing.id)).toEqual(playing);
    expect(await phone.store.getGame(done.id)).toEqual(done);
  });

  it('fills a missing Storyteller only once and shares it with guests alongside MVP', async () => {
    const phone = device('phone');
    const guest = viewer('guest');
    const over = finished('old');
    const playing = game('playing');
    await phone.store.putGame(over);
    await phone.store.putGame(playing);
    await syncAll(phone, guest);
    await expect(phone.store.setPastStoryteller(playing, 'Lou')).rejects.toThrow(/in progress/);
    await expect(phone.store.setPastStoryteller(over, friend('absent'))).rejects.toThrow(/changed/);
    expect(await phone.store.listFriends()).toEqual([]);
    const saved = await phone.store.setPastStoryteller(over, 'Lou');
    const [lou] = await phone.store.listFriends();
    expect(lou).toMatchObject({ name: 'Lou', active: false });
    await expect(phone.store.setPastStoryteller(over, 'Jill')).rejects.toThrow(/changed/);
    await expect(phone.store.setPastStoryteller(saved, 'Jill')).rejects.toThrow(/already/);
    await syncAll(phone, guest);
    const mvp = { type: 'MvpSet', playerId: null, declined: true } as const;
    await phone.store.setPastMvp(saved, mvp);
    await syncAll(phone, guest);
    const reviewed = (await guest.store.getGame('old'))!;
    expect(reviewed.events.at(-2)?.event).toMatchObject({
      type: 'StorytellerSet',
      rosterId: lou!.id,
      name: 'Lou',
    });
    expect(reviewed.events.at(-1)?.event).toEqual(mvp);
    expect(await guest.store.listFriends()).toEqual([lou]);
  });

  it('keeps the first confirmed Storyteller when two phones fill a gap offline', async () => {
    const a = device('first');
    const b = device('second');
    const guest = viewer('guest');
    const over = finished('old');
    await a.store.putGame(over);
    await syncAll(a, b);
    const assign = (id: string) => ({ type: 'StorytellerSet' as const, rosterId: id, name: id });
    await a.store.putGame(appendAction(over, [assign('Ana')], '2026-11-01T12:00:00Z'));
    await b.store.putGame(appendAction(over, [assign('Ben')], '2026-11-01T13:00:00Z'));
    await syncAll(a, b, guest);
    for (const d of [b, guest]) {
      expect((await d.store.getGame('old'))?.events.at(-1)?.event).toEqual(assign('Ana'));
    }
  });

  it('shows an MVP awarded after the finished game was already shared', async () => {
    const phone = device('phone');
    const guest = viewer('guest');
    const over = appendAction(
      game('award'),
      [
        { type: 'PlayerSeated', playerId: 'mia', name: 'Mia', seatIndex: 0 },
        { type: 'NightStarted', night: 1 },
        { type: 'GameEnded', winner: 'good', reason: 'Over' },
      ],
      '2026-11-01T11:00:00.000Z',
    );
    await phone.store.putGame(over);
    await syncAll(phone, guest);
    expect(await gameIds(guest)).toEqual(['award']);
    const award = { type: 'MvpSet', playerId: 'mia' } as const;
    const other = device('other');
    await syncAll(other);
    const declined = { type: 'MvpSet', playerId: null, declined: true } as const;
    const noAward = await other.store.setPastMvp(over, declined);
    await syncAll(other, guest, phone);
    expect((await guest.store.getGame('award'))?.events.at(-1)?.event).toEqual(declined);
    expect(await other.store.remoteGameIds()).toContain('award');
    await expect(phone.store.setPastMvp(over, award)).rejects.toThrow(/changed/);
    await phone.store.setPastMvp(noAward, award);
    await syncAll(phone, guest);
    expect((await guest.store.getGame('award'))?.events.at(-1)?.event).toEqual(award);
    await other.store.deleteGame('award');
    await expect(other.store.setPastMvp(noAward, award)).rejects.toThrow();
    expect(await other.store.getGame('award')).toBeUndefined();
  });

  it('sees finished games and the players, never a game being played or a prepared bag', async () => {
    const phone = device('phone');
    await phone.store.putGame(finished('done'));
    await phone.store.putGame(game('playing'));
    await phone.store.putFriend(friend('f1', 'Mia'));
    await phone.store.putPreparedBag(bag('b1'));
    await phone.store.saveSettings({ storytellerName: 'Nick' });
    await syncAll(phone);

    const guest = viewer('guest');
    await syncAll(guest);
    expect(await gameIds(guest)).toEqual(['done']);
    expect(await friendNames(guest)).toEqual(['Mia']);
    expect(await guest.store.listPreparedBags()).toEqual([]);
    expect(guest.status).toMatchObject({ state: 'idle' });
  });

  it('a game that finishes later shows up; one that is deleted goes', async () => {
    const phone = device('phone');
    await phone.store.putGame(game('g1'));
    await syncAll(phone);
    const guest = viewer('guest');
    await syncAll(guest);
    expect(await gameIds(guest)).toEqual([]);

    await phone.store.putGame(finished('g1'));
    await syncAll(phone, guest);
    expect(await gameIds(guest)).toEqual(['g1']);

    await phone.store.deleteGame('g1');
    await syncAll(phone, guest);
    expect(await gameIds(guest)).toEqual([]);
  });

  it("a looking device can't add players or games: nothing like that reaches the server", async () => {
    const guest = viewer('guest');
    await guest.store.putFriend(friend('troll', 'Troll'));
    await guest.store.putGame(finished('fake'));
    await syncAll(guest);
    const phone = device('phone');
    await syncAll(phone);
    expect(await friendNames(phone)).toEqual([]);
    expect(await gameIds(phone)).toEqual([]);
  });

  it("who's coming, and photos, from a looking device reach everyone; names don't", async () => {
    const phone = device('phone');
    await phone.store.putFriend({ ...friend('f1', 'Mia'), active: false });
    await syncAll(phone);
    const guest = viewer('guest');
    await syncAll(guest);
    const [mia] = await guest.store.listFriends();
    const photo = 'data:image/jpeg;base64,AAAA';
    await guest.store.putFriend({ ...mia!, name: 'Renamed', active: true, photo });
    await syncAll(guest, phone);
    const [after] = await phone.store.listFriends();
    expect(after).toMatchObject({ name: 'Mia', active: true, photo });
  });
});
