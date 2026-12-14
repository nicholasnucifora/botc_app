import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocKind, SyncDoc, SyncRequest, SyncResponse } from '../../server/protocol';
import { randomGame } from '../engine/testing/randomGame';
import { TROUBLE_BREWING } from '../data/scripts';
import { useBackgroundSync } from './backgroundSync';
import { settingsKey } from './hostSession';
import type { KnownHost } from './hosts';
import { moveGameTo, playersOf, useMovedTo } from './otherHost';
import { store } from './persistence/db';
import type { SavedGame } from './persistence/saveFormat';

/** The other host, on a server that answers with these, one after another. */
let replies: Array<Partial<SyncResponse> | 'offline'>;
let asked: SyncRequest[];
const saved = new Map<string, string>();
let run = 0;

beforeEach(() => {
  saved.clear();
  asked = [];
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
  vi.stubGlobal('fetch', (_url: string, { body }: { body: string }) => {
    const reply = replies.shift();
    if (!reply || reply === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    asked.push(JSON.parse(body) as SyncRequest);
    const all: SyncResponse = { changes: [], cursor: 0, hasMore: false, rejected: [], ...reply };
    return Promise.resolve(new Response(JSON.stringify(all)));
  });
});
afterEach(() => vi.unstubAllGlobals());

const host = (): KnownHost => ({ id: `other-${++run}`, name: 'Other', hint: '', key: 'key' });
const doc = (kind: DocKind, id: string, data: unknown): SyncDoc => ({
  kind,
  id,
  updatedAt: '2026-12-01T00:00:00.000Z',
  deleted: false,
  data: JSON.stringify(data),
});
const friend = (name: string) =>
  doc('friend', name, {
    id: name,
    name,
    active: false,
    addedAt: '2026-11-01T00:00:00.000Z',
    photo: 'data:image/jpeg;base64,AAAA',
  });

describe("another host's players", () => {
  it('are everyone on their list now, photos and all, and only what has changed next time', async () => {
    const other = host();
    replies = [
      { changes: [friend('Dom'), friend('Michael')], cursor: 2, hasMore: true },
      { changes: [friend('Michael Kid')], cursor: 3 },
      { cursor: 3 },
    ];
    const players = await playersOf(other);
    expect(players.map((f) => f.name).sort()).toEqual(['Dom', 'Michael', 'Michael Kid']);
    expect(players.every((f) => f.photo)).toBe(true);
    expect(await playersOf(other)).toHaveLength(3);
    expect(asked.map((r) => r.since)).toEqual([0, 2, 3]);
  });

  it("don't use up news of who's storytelling there: it's kept for when that host's opened", async () => {
    const other = host();
    const key = settingsKey(other.id);
    saved.set(key, JSON.stringify({ storyteller: 'dom' }));
    replies = [{ changes: [doc('settings', 'settings', { storyteller: 'michael' })], cursor: 1 }];
    await playersOf(other);
    expect(JSON.parse(saved.get(key)!)).toMatchObject({ storyteller: 'michael' });
    // Nothing new: left alone.
    const was = saved.get(key);
    replies = [{ cursor: 1 }];
    await playersOf(other);
    expect(saved.get(key)).toBe(was);
  });

  it("can't be had without a connection, but keeps what did arrive", async () => {
    const other = host();
    replies = [
      {
        changes: [doc('settings', 'settings', { storyteller: 'michael' })],
        cursor: 1,
        hasMore: true,
      },
      'offline',
    ];
    await expect(playersOf(other)).rejects.toThrow('Failed to fetch');
    expect(JSON.parse(saved.get(settingsKey(other.id))!)).toMatchObject({ storyteller: 'michael' });
  });
});

describe('moving a game from this device', () => {
  const at = '2026-12-07T09:00:00.000Z';
  const game = (id: string): SavedGame => ({
    formatVersion: 1,
    id,
    scriptId: TROUBLE_BREWING.id,
    createdAt: at,
    updatedAt: at,
    events: randomGame(TROUBLE_BREWING, 5, 4).map((l) => ({ ...l, at })),
  });
  /** What's on screen, each time it changes: where a game's said to have gone, and the lists. */
  const watch = () => {
    const seen: string[] = [];
    const stops = [
      useMovedTo.subscribe(({ host }) => seen.push(`moved to ${host?.name}`)),
      useBackgroundSync.subscribe(() => seen.push('lists read again')),
    ];
    return { seen, stop: () => stops.forEach((stop) => stop()) };
  };

  it("only goes from the screen once everything's done, and then says where it went", async () => {
    await store.putGame(game('g1'));
    const { seen, stop } = watch();
    let before: string[] = [];
    replies = [{}, { changes: [friend('Dom')], cursor: 1 }];
    const real = fetch;
    vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => {
      before = [...seen];
      return real(...args);
    });
    await moveGameTo(host(), { game: game('g1'), found: new Map(), joining: [] });
    stop();
    expect(asked).toHaveLength(2);
    expect(before).toEqual([]);
    expect(seen).toEqual(['lists read again', 'moved to Other']);
    expect(await store.getGame('g1')).toBeUndefined();
  });

  it("is done even if the connection goes before this device's copy of that host is updated", async () => {
    await store.putGame(game('g2'));
    replies = [{}, 'offline'];
    await moveGameTo(host(), { game: game('g2'), found: new Map(), joining: [] });
    expect(await store.getGame('g2')).toBeUndefined();
  });

  it("stays, and isn't said to have moved, if it couldn't be saved there", async () => {
    await store.putGame(game('g3'));
    const { seen, stop } = watch();
    replies = ['offline'];
    const moving = moveGameTo(host(), { game: game('g3'), found: new Map(), joining: [] });
    await expect(moving).rejects.toThrow('Failed to fetch');
    stop();
    expect(seen).toEqual([]);
    expect(await store.getGame('g3')).toBeDefined();
  });
});
