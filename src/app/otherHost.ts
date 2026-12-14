import { create } from 'zustand';
import type { SyncRequest } from '../../server/protocol';
import { useBackgroundSync } from './backgroundSync';
import { useGameStore } from './gameStore';
import { sendSync, type KnownHost } from './hosts';
import { moveGame, type Move } from './moveGame';
import { dbNameFor, LocalStore, noRemoteChanges, store, type Friend } from './persistence/db';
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
