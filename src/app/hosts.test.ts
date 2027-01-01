import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const saved = new Map<string, string>();
const host = { id: 'river', name: 'River House', hint: '' };

beforeEach(() => {
  vi.resetModules();
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
  vi.stubGlobal('location', { reload: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

describe('separate locations', () => {
  it('keeps sign-in when switching, but forgets only the current location on log out', async () => {
    saved.set('botc.currentHost', host.id);
    const { leaveHost, logOut, knownHost, rememberHost, enterHost } = await import('./hosts');
    rememberHost(host, 'first');
    rememberHost({ ...host, id: 'hill' }, 'second');
    leaveHost();
    expect(saved.has('botc.currentHost')).toBe(false);
    expect(knownHost(host.id)?.key).toBe('first');
    enterHost(host, 'first');
    logOut();
    expect(saved.has('botc.currentHost')).toBe(false);
    expect(knownHost(host.id)).toBeUndefined();
    expect(knownHost('hill')?.key).toBe('second');
  });

  it('keeps passwordless creation on one browser and never reuses an open session after locking', async () => {
    saved.set('botc.currentHost', host.id);
    const { rememberHost, joinOpenHost, savedAccess, logOut } = await import('./hosts');
    const open = { ...host, open: true };
    rememberHost(open, 'creator');
    logOut();
    expect(savedAccess(host)).toBeUndefined();
    expect(await joinOpenHost(open)).toBe('creator');
    rememberHost({ ...host, hint: 'Reminder' }, 'new');
    logOut();
    const fetch = vi.fn(async () => Response.json({ key: 'open-guest' }));
    vi.stubGlobal('fetch', fetch);
    expect(await joinOpenHost(open)).toBe('open-guest');
    expect(fetch).toHaveBeenCalledOnce();
    rememberHost(open, 'open-guest');
    expect(savedAccess(host)).toBeUndefined();
    await expect(joinOpenHost(host)).rejects.toThrow(/password/);
  });

  it('distinguishes last opened here from a remote save and handles bad timestamps', async () => {
    const { markOpened, sessionTime } = await import('./gameVisits');
    const before = '2026-11-01T18:39:00Z';
    saved.set('grim-hour.opened.null', '[null,["demo",1e40]]');
    expect(sessionTime('demo', before, false)?.label).toMatch(/^Updated/);
    markOpened('demo');
    expect(sessionTime('demo', before, false)?.label).toMatch(/^Opened/);
    expect(sessionTime('demo', before, true)?.label).toMatch(/^Updated/);
    expect(sessionTime('other', 'invalid', false)).toBeUndefined();
  });

  it('leaves old device data in place when opening saved, guest and new locations', async () => {
    const { enterHost, viewHost, hasDeviceData } = await import('./hosts');
    const { dbNameFor, LocalStore } = await import('./persistence/db');
    const { newGame } = await import('./gameLog');
    const local = new LocalStore(dbNameFor('local'));
    const home = new LocalStore(dbNameFor(host.id));
    const fresh = new LocalStore(dbNameFor('hill'));
    const addedAt = '2026-12-01T12:00:00Z';
    const friend = { id: 'a', name: 'Alex', addedAt, active: false };
    await home.putFriend(friend);
    await local.putFriend({ ...friend, id: 'b', photo: 'data:image/jpeg;base64,AAAA' });
    await local.putGame(newGame('old', 'trouble-brewing', addedAt));
    saved.set('botc.settings', '{"storyteller":"b"}');
    expect(await hasDeviceData()).toBe(true);
    const before = await home.pending(10, 10000);
    viewHost(host);
    enterHost(host, 'sample');
    enterHost({ ...host, id: 'hill' }, 'sample');
    expect(await home.pending(10, 10000)).toEqual(before);
    expect(await home.listFriends()).toEqual([friend]);
    expect(await fresh.pendingCount()).toBe(0);
    expect(await fresh.counts()).toEqual({ games: 0, friends: 0, bags: 0 });
    expect(saved.has('botc.settings.hill')).toBe(false);
    expect(await local.counts()).toEqual({ games: 1, friends: 1, bags: 0 });
    expect(await hasDeviceData()).toBe(true);
    saved.set('botc.legacyMovedTo', 'river');
    expect(await hasDeviceData()).toBe(false);
    local.close();
    home.close();
    fresh.close();
  });

  it('keeps the open tab on its own host and access level when another tab switches', async () => {
    saved.set('botc.currentHost', host.id);
    saved.set('botc.viewingOnly', '1');
    const { currentHostId, viewingOnly } = await import('./hostSession');
    const { useNavigation } = await import('./navigation');
    saved.set('botc.currentHost', 'hill');
    saved.delete('botc.viewingOnly');
    expect(currentHostId()).toBe(host.id);
    expect(viewingOnly()).toBe(true);
    useNavigation.getState().reset({ name: 'stats' });
    expect(saved.has('botc.navigation')).toBe(false);
  });

  it('opens device-only games on their own home screen without guest restrictions', async () => {
    saved.set('botc.viewingOnly', '1');
    saved.set('botc.navigation', '[{"name":"stats"}]');
    const { stayOnThisPhone } = await import('./hosts');
    stayOnThisPhone();
    expect(saved.get('botc.currentHost')).toBe('local');
    expect(saved.has('botc.viewingOnly')).toBe(false);
    expect(saved.has('botc.navigation')).toBe(false);
    expect(location.reload).toHaveBeenCalledOnce();
  });
});
