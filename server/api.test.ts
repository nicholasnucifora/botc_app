import { beforeEach, describe, expect, it } from 'vitest';
import { handleApi, type D1Like } from './api';
import { PULL_PAGE_SIZE, type SyncDoc, type SyncRequest, type SyncResponse } from './protocol';
import { sqliteD1 } from './testing/sqliteD1';

let db: D1Like;
beforeEach(() => {
  db = sqliteD1();
});

const call = (method: string, path: string, body?: unknown, key?: string) =>
  handleApi(
    new Request(`https://example.test/api/${path}`, {
      method,
      ...(body !== undefined && { body: JSON.stringify(body) }),
      ...(key && { headers: { Authorization: `Bearer ${key}` } }),
    }),
    db,
  );

async function create(name = "Nick's house", password = 'Fluffy', hint = 'The dog?') {
  const res = await call('POST', 'hosts', { name, password, hint });
  expect(res.status).toBe(201);
  return (await res.json()) as { host: { id: string; name: string }; key: string };
}

const doc = (id: string, updatedAt: string, data: string | null = `{"id":"${id}"}`): SyncDoc => ({
  kind: 'friend',
  id,
  updatedAt,
  deleted: data === null,
  data,
});

async function sync(hostId: string, key: string, request: Partial<SyncRequest>) {
  const res = await call(
    'POST',
    `hosts/${hostId}/sync`,
    { device: 'phone', since: 0, changes: [], ...request },
    key,
  );
  expect(res.status).toBe(200);
  return (await res.json()) as SyncResponse;
}

describe('hosts', () => {
  it('lists every host by name and reminder, never the password', async () => {
    await create('Sam');
    await create('alex');
    const res = await call('GET', 'hosts');
    const { hosts } = (await res.json()) as { hosts: Array<Record<string, unknown>> };
    expect(hosts.map((h) => h.name)).toEqual(['alex', 'Sam']);
    expect(Object.keys(hosts[0]!).sort()).toEqual(['hint', 'id', 'name']);
  });

  it('needs a name, a password and a reminder, and no two hosts can share a name', async () => {
    expect((await call('POST', 'hosts', { name: 'Sam', password: 'x' })).status).toBe(400);
    expect((await call('POST', 'hosts', { name: ' ', password: 'x', hint: 'y' })).status).toBe(400);
    await create('Sam');
    const clash = await call('POST', 'hosts', { name: 'sam', password: 'x', hint: 'y' });
    expect(clash.status).toBe(409);
  });

  it('opens with the right password, ignoring capitals and stray spaces', async () => {
    const { host, key } = await create();
    const wrong = await call('POST', `hosts/${host.id}/unlock`, { password: 'Rex' });
    expect(wrong.status).toBe(401);
    const right = await call('POST', `hosts/${host.id}/unlock`, { password: ' fluffy ' });
    expect(right.status).toBe(200);
    expect(await right.json()).toEqual({ key });
  });

  it('requires an explicit choice to open Storyteller access, keeping management private', async () => {
    for (const open of [undefined, null, 0, 'true', false]) {
      expect((await call('POST', 'hosts', { name: 'Workshop', open })).status).toBe(400);
    }
    const res = await call('POST', 'hosts', { name: 'Workshop', open: true });
    expect(res.status).toBe(201);
    const { host, key } = (await res.json()) as { host: { id: string }; key: string };
    const path = 'hosts/' + host.id;
    const list = await call('GET', 'hosts');
    expect(await list.json()).toEqual({
      hosts: [{ id: host.id, name: 'Workshop', open: true, hint: '' }],
    });
    const join = await call('POST', path + '/unlock', { open: true });
    expect(join.status).toBe(200);
    const visitor = ((await join.json()) as { key: string }).key;
    expect(visitor).not.toBe(key);
    await sync(host.id, visitor, {
      changes: [{ ...doc('bag', '2026-11-01T00:00:00Z'), kind: 'bag' }],
    });
    expect(await (await call('POST', path + '/view', { since: 0 })).json()).toMatchObject({
      changes: [],
    });
    const secure = { open: false, hint: 'New dog?', password: 'Rex' };
    expect((await call('PATCH', path, secure, visitor)).status).toBe(401);
    expect((await call('PATCH', path, { open: false }, key)).status).toBe(400);
    expect((await call('PATCH', path, secure, key)).status).toBe(200);
    expect((await call('POST', path + '/unlock', { open: true, password: 'Rex' })).status).toBe(
      401,
    );
    for (const prior of [visitor, key])
      expect((await call('POST', path + '/sync', {}, prior)).status).toBe(401);
    expect((await call('POST', path + '/unlock', { password: 'Rex' })).status).toBe(200);
  });

  it('keeps existing locations protected and revokes open sessions when protection returns', async () => {
    const { host, key } = await create();
    const path = 'hosts/' + host.id;
    const join = () => call('POST', path + '/unlock', { open: true });
    expect((await join()).status).toBe(401);
    expect((await call('PATCH', path, { open: 'true' }, key)).status).toBe(400);
    expect((await call('PATCH', path, { open: true }, key)).status).toBe(200);
    const visitor = ((await (await join()).json()) as { key: string }).key;
    const other = await create('Other');
    expect((await call('POST', 'hosts/' + other.host.id + '/sync', {}, visitor)).status).toBe(401);
    await sync(host.id, visitor, {});
    expect((await call('PATCH', path, { open: false }, key)).status).toBe(200);
    expect((await join()).status).toBe(401);
    expect((await call('POST', path + '/sync', {}, visitor)).status).toBe(401);
    expect((await call('POST', path + '/unlock', { password: 'Fluffy' })).status).toBe(200);
  });

  it('a new password locks out devices using the old one', async () => {
    const { host, key } = await create();
    const res = await call('PATCH', `hosts/${host.id}`, { password: 'Rex', hint: 'New dog?' }, key);
    const updated = (await res.json()) as { host: { hint: string }; key: string };
    expect(updated.host.hint).toBe('New dog?');
    expect(updated.key).not.toBe(key);
    expect((await call('POST', `hosts/${host.id}/sync`, {}, key)).status).toBe(401);
    await sync(host.id, updated.key, {});
    expect((await call('POST', `hosts/${host.id}/unlock`, { password: 'fluffy' })).status).toBe(
      401,
    );
  });

  it('changing the name alone keeps the password', async () => {
    const { host, key } = await create();
    const res = await call('PATCH', `hosts/${host.id}`, { name: 'The Den' }, key);
    expect(await res.json()).toMatchObject({ host: { name: 'The Den' }, key });
  });
});

describe('syncing', () => {
  it('refuses anyone without the password', async () => {
    const { host } = await create();
    const body = { device: 'phone', since: 0, changes: [] };
    expect((await call('POST', `hosts/${host.id}/sync`, body)).status).toBe(401);
    expect((await call('POST', `hosts/${host.id}/sync`, body, 'guess')).status).toBe(401);
    expect((await call('POST', 'hosts/nobody/sync', body, 'guess')).status).toBe(404);
  });

  it("keeps hosts' things apart", async () => {
    const a = await create('A');
    const b = await create('B');
    await sync(a.host.id, a.key, { changes: [doc('f1', '2026-11-01T00:00:00.000Z')] });
    const res = await sync(b.host.id, b.key, { device: 'other' });
    expect(res.changes).toEqual([]);
    expect(res.cursor).toBe(0);
  });

  it('sends a change to other devices, not back to the one that made it', async () => {
    const { host, key } = await create();
    const change = doc('f1', '2026-11-01T00:00:00.000Z');
    const mine = await sync(host.id, key, { changes: [change] });
    expect(mine.changes).toEqual([]);
    expect(mine.cursor).toBe(1);
    const theirs = await sync(host.id, key, { device: 'laptop' });
    expect(theirs.changes).toEqual([change]);
    expect(theirs.cursor).toBe(1);
    const again = await sync(host.id, key, { device: 'laptop', since: theirs.cursor });
    expect(again.changes).toEqual([]);
  });

  it('the latest change wins, and the device that lost is told what it lost to', async () => {
    const { host, key } = await create();
    const later = doc('f1', '2026-11-01T12:00:00.000Z', '{"name":"later"}');
    await sync(host.id, key, { device: 'laptop', changes: [later] });
    const earlier = doc('f1', '2026-11-01T09:00:00.000Z', '{"name":"earlier"}');
    const res = await sync(host.id, key, { since: 1, changes: [earlier] });
    expect(res.changes).toEqual([later]);
    const fresh = await sync(host.id, key, { device: 'tablet' });
    expect(fresh.changes).toEqual([later]);
  });

  it('tells other devices about a deletion, and keeps the data in case it was a mistake', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [doc('f1', '2026-11-01T00:00:00.000Z')] });
    const removed = doc('f1', '2026-11-02T00:00:00.000Z', null);
    await sync(host.id, key, { changes: [removed] });
    const res = await sync(host.id, key, { device: 'laptop' });
    expect(res.changes).toEqual([removed]);
    const row = await db.prepare('SELECT deleted, data FROM documents').first();
    expect(row).toEqual({ deleted: 1, data: '{"id":"f1"}' });
  });

  it('a deletion can be overtaken by a later change', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [doc('f1', '2026-11-02T00:00:00.000Z', null)] });
    const back = doc('f1', '2026-11-03T00:00:00.000Z', '{"back":true}');
    await sync(host.id, key, { device: 'laptop', changes: [back] });
    const res = await sync(host.id, key, { since: 1 });
    expect(res.changes).toEqual([back]);
  });

  it('sends a long list a page at a time without skipping any', async () => {
    const { host, key } = await create();
    const total = PULL_PAGE_SIZE * 2 + 3;
    for (let i = 0; i < total; i += 20) {
      const changes = Array.from({ length: Math.min(20, total - i) }, (_, j) =>
        doc(`f${i + j}`, '2026-11-01T00:00:00.000Z'),
      );
      await sync(host.id, key, { changes });
    }
    const seen: string[] = [];
    let since = 0;
    for (;;) {
      const res = await sync(host.id, key, { device: 'laptop', since });
      seen.push(...res.changes.map((c) => c.id));
      since = res.cursor;
      if (!res.hasMore) break;
    }
    expect(new Set(seen).size).toBe(total);
    expect(seen).toHaveLength(total);
  });

  it('turns away nonsense and anything too big, without losing the rest', async () => {
    const { host, key } = await create();
    const url = `hosts/${host.id}/sync`;
    const send = (changes: unknown) =>
      call('POST', url, { device: 'phone', since: 0, changes }, key);
    expect((await send([{ kind: 'pizza', id: 'x' }])).status).toBe(400);
    const tooMany = Array.from({ length: 21 }, (_, i) => doc(`f${i}`, '2026-11-01T00:00:00.000Z'));
    expect((await send(tooMany)).status).toBe(413);

    const big = doc('big', '2026-11-01T00:00:00.000Z', 'x'.repeat(1_500_001));
    const small = doc('small', '2026-11-01T00:00:00.000Z');
    const res = await sync(host.id, key, { changes: [big, small] });
    expect(res.rejected).toEqual([{ kind: 'friend', id: 'big' }]);
    expect((await sync(host.id, key, { device: 'laptop' })).changes).toEqual([small]);
  });

  it("doesn't know other addresses", async () => {
    expect((await call('GET', 'pizza')).status).toBe(404);
    expect((await call('DELETE', 'hosts')).status).toBe(404);
  });
});

describe('looking without the password', () => {
  const at = (n: number) => `2026-11-0${n}T00:00:00.000Z`;
  const game = (id: string, n: number, finished: boolean): SyncDoc => ({
    kind: 'game',
    id,
    updatedAt: at(n),
    deleted: false,
    data: JSON.stringify({
      id,
      events: [
        { seq: 1, event: { type: 'GameCreated' } },
        ...(finished ? [{ seq: 2, event: { type: 'GameEnded', winner: 'good' } }] : []),
      ],
    }),
  });
  const other = (kind: 'bag' | 'settings' | 'script', id: string): SyncDoc => ({
    kind,
    id,
    updatedAt: at(1),
    deleted: false,
    data: '{"secret":true}',
  });

  async function view(hostId: string, since = 0) {
    const res = await call('POST', `hosts/${hostId}/view`, { since });
    expect(res.status).toBe(200);
    return (await res.json()) as SyncResponse;
  }

  it('shows the players and finished games, never a game being played or a prepared bag', async () => {
    const { host, key } = await create();
    await sync(host.id, key, {
      changes: [
        doc('f1', at(1)),
        game('done', 1, true),
        game('playing', 1, false),
        other('bag', 'b1'),
        other('script', 'sheet1'),
        other('settings', 'settings'),
      ],
    });
    const res = await view(host.id);
    const seen = Object.fromEntries(res.changes.map((c) => [c.id, c]));
    expect(Object.keys(seen).sort()).toEqual(['done', 'f1', 'playing']);
    expect(seen.f1!.data).toBe('{"id":"f1"}');
    expect(seen.done!.deleted).toBe(false);
    expect(seen.done!.data).toContain('GameEnded');
    // The game being played is only ever "gone", with nothing of it sent.
    expect(seen.playing).toEqual({
      kind: 'game',
      id: 'playing',
      updatedAt: at(1),
      deleted: true,
      data: null,
    });
    expect(JSON.stringify(res)).not.toContain('secret');
  });

  it('a game that was over but has been reopened goes again', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [game('g1', 1, true)] });
    const first = await view(host.id);
    expect(first.changes[0]!.deleted).toBe(false);
    await sync(host.id, key, { changes: [game('g1', 2, false)] });
    const next = await view(host.id, first.cursor);
    expect(next.changes).toEqual([
      { kind: 'game', id: 'g1', updatedAt: at(2), deleted: true, data: null },
    ]);
  });

  it('a deleted game goes, without its data', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [game('g1', 1, true)] });
    await sync(host.id, key, {
      changes: [{ kind: 'game', id: 'g1', updatedAt: at(2), deleted: true, data: null }],
    });
    const res = await view(host.id);
    expect(res.changes).toEqual([
      { kind: 'game', id: 'g1', updatedAt: at(2), deleted: true, data: null },
    ]);
  });

  it('pages through, and its cursor passes over things it never shows', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [other('bag', 'b1'), doc('f1', at(1))] });
    const res = await view(host.id);
    expect(res.changes.map((c) => c.id)).toEqual(['f1']);
    expect(res.cursor).toBe(2);
    expect((await view(host.id, res.cursor)).changes).toEqual([]);
  });

  it("can't change anything, and only knows hosts that exist", async () => {
    const { host } = await create();
    expect((await call('POST', `hosts/${host.id}/view`, { since: -1 })).status).toBe(400);
    expect((await call('POST', 'hosts/nobody/view', { since: 0 })).status).toBe(404);
    const sneaky = await call('POST', `hosts/${host.id}/view`, {
      since: 0,
      changes: [doc('f1', at(1))],
    });
    expect(((await sneaky.json()) as SyncResponse).changes).toEqual([]);
    expect(await db.prepare('SELECT COUNT(*) AS n FROM documents').first()).toEqual({ n: 0 });
  });
});

describe("saying who's coming without the password", () => {
  const at = (n: number) => `2026-11-0${n}T00:00:00.000Z`;
  const player = (fields: Record<string, unknown>, n: number): SyncDoc => ({
    kind: 'friend',
    id: 'f1',
    updatedAt: at(n),
    deleted: false,
    data: JSON.stringify({ id: 'f1', name: 'Mia', active: false, addedAt: at(1), ...fields }),
  });
  async function rsvp(hostId: string, changes: SyncDoc[]) {
    return call('POST', `hosts/${hostId}/players`, { device: 'their-phone', changes });
  }
  async function miaFor(hostId: string, key: string) {
    const all = await sync(hostId, key, { device: 'host-phone' });
    const row = all.changes.find((c) => c.kind === 'friend' && c.id === 'f1');
    return JSON.parse(row!.data!) as Record<string, unknown>;
  }

  it('changes who is coming and photos, and the host gets it', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [player({}, 1)] });
    const photo = 'data:image/jpeg;base64,AAAA';
    const res = await rsvp(host.id, [player({ active: true, photo }, 2)]);
    expect(res.status).toBe(200);
    expect(await miaFor(host.id, key)).toMatchObject({ name: 'Mia', active: true, photo });
  });

  it('nothing else about them changes, and nobody can be added or removed', async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [player({}, 1)] });
    await rsvp(host.id, [
      player({ name: 'Renamed', photo: 'javascript:alert(1)', secret: true }, 2),
      { ...player({}, 2), id: 'new-player', data: '{"id":"new-player","name":"Who"}' },
      { ...player({}, 3), deleted: true, data: null },
      { kind: 'game', id: 'g1', updatedAt: at(2), deleted: false, data: '{"events":[]}' },
    ]);
    const all = await sync(host.id, key, { device: 'host-phone' });
    expect(all.changes.map((c) => `${c.kind}:${c.id}:${c.deleted}`)).toEqual(['friend:f1:false']);
    const mia = await miaFor(host.id, key);
    expect(mia).toMatchObject({ name: 'Mia', active: false });
    expect(mia).not.toHaveProperty('photo');
    expect(mia).not.toHaveProperty('secret');
  });

  it("an older change doesn't win over a newer one", async () => {
    const { host, key } = await create();
    await sync(host.id, key, { changes: [player({ active: true }, 5)] });
    await rsvp(host.id, [player({ active: false }, 2)]);
    expect(await miaFor(host.id, key)).toMatchObject({ active: true });
  });
});
