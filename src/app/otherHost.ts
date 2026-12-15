import { create } from 'zustand';
import type { SyncRequest } from '../../server/protocol';
import { useBackgroundSync } from './backgroundSync';
import { useGameStore } from './gameStore';
import { sendSync, type KnownHost } from './hosts';
import type { PlayerMatch } from './legacyMerge';
import { moveGame, type Move } from './moveGame';
import {
  dbNameFor,
  LEGACY_DB_NAME,
  LocalStore,
  noRemoteChanges,
  sameName,
  store,
  type Friend,
} from './persistence/db';
import { usePreparedBags } from './preparedBags';
import { keepSettingsFor } from './settings';
import { syncNow } from './sync';

/** A host other than the one that's open, for moving a game to it. */

const sendTo = (host: KnownHost) => (request: SyncRequest) => sendSync(host.id, host.key, request);

/**
 * Another host's players, as they are right now. It brings this device's copy of that host up to
 * date on the way, so throws without a connection, or if the password has changed.
 */
export async function playersOf(host: KnownHost): Promise<Friend[]> {
  const theirs = new LocalStore(dbNameFor(host.id));
  const applied = noRemoteChanges();
  try {
    await syncNow(theirs, sendTo(host), applied);
    return await theirs.listFriends();
  } finally {
    // The rest is read from that copy when the host's opened, but not its settings.
    if (applied.settings !== undefined) keepSettingsFor(host.id, applied.settings);
    theirs.close();
  }
}

/**
 * Finds this phone's older players (from before hosts) on a host's list, by name. A name that's on
 * either list more than once isn't matched, as it isn't clear who's who: that player is added as
 * they are.
 */
export function matchPlayers(ours: readonly Friend[], theirs: readonly Friend[]): PlayerMatch {
  const matched = new Map<string, Friend>();
  const joining: Friend[] = [];
  for (const friend of ours) {
    const same = theirs.filter((f) => sameName(f.name, friend.name));
    const twice = ours.filter((f) => sameName(f.name, friend.name)).length > 1;
    if (same.length === 1 && !twice) matched.set(friend.id, same[0]!);
    else joining.push(friend);
  }
  return { matched, joining };
}

/**
 * Who of this phone's older players are on a host's list already, before they're brought in (see
 * `LocalStore.bringFrom`). It brings this device's copy of that host up to date on the way, so it
 * throws without a connection.
 */
export async function planLegacyMove(host: KnownHost): Promise<PlayerMatch> {
  const theirs = await playersOf(host);
  const legacy = new LocalStore(LEGACY_DB_NAME);
  try {
    return matchPlayers(await legacy.listFriends(), theirs);
  } finally {
    legacy.close();
  }
}

/** Where a game has just been moved to, until they've been told. */
export const useMovedTo = create<{ host: KnownHost | null }>(() => ({ host: null }));

/** Moves one of this host's games to another (see `moveGame`). */
export async function moveGameTo(host: KnownHost, move: Move): Promise<void> {
  await moveGame(move, store, sendTo(host));
  await usePreparedBags.getState().movedOn(move.game.id);
  // So it's there straight away if this device opens that host next. If not, it'll follow.
  await playersOf(host).catch(() => []);
  // Only once all that's done does it go from the screen: the lists and the stats read the games
  // again.
  if (useGameStore.getState().game?.id === move.game.id) useGameStore.getState().close();
  useBackgroundSync.setState((s) => ({ revision: s.revision + 1 }));
  useMovedTo.setState({ host });
}
