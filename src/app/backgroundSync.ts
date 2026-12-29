import { create } from 'zustand';
import { useFriends } from './friends';
import { useGameStore } from './gameStore';
import { currentHostId, LOCAL_HOST, viewingOnly } from './hostSession';
import { fetchView, knownHost, sendPlayers, sendSync } from './hosts';
import { store } from './persistence/db';
import { usePreparedBags } from './preparedBags';
import { useSettings } from './settings';
import { lookingSync, Syncer, type SyncStatus } from './sync';

/** How the backing up is going, for the screen. */
interface BackgroundSync extends SyncStatus {
  /** Goes up when other devices' changes arrive, so screens can read their data again. */
  revision: number;
}

export async function checkNewGame(id: string) {
  if (!running || !navigator.onLine) return true;
  running.request();
  return store.checkStart(id);
}

export const useBackgroundSync = create<BackgroundSync>(() => ({
  state: 'syncing',
  lastSyncedAt: null,
  pending: 0,
  revision: 0,
}));

/** A game in play is backed up at most this often: it changes constantly. */
const GAME_IN_PLAY_MS = 60_000;
const OTHER_CHANGES_MS = 2_000;
/** How often to look for other devices' changes while the app is on screen. */
const CHECK_MS = 60_000;

let running: Syncer | null = null;

/**
 * Looks for other devices' changes now, rather than within a minute: for screens that show what
 * other people might have just done on their phones (a bag they've made).
 */
export function checkForChanges(): void {
  running?.request();
}

/** Call once at startup: keeps the current host backed up, whenever there's a connection. */
export function startBackgroundSync(): void {
  const hostId = currentHostId();
  if (!hostId || hostId === LOCAL_HOST) return;

  const viewing = viewingOnly();
  const syncer = new Syncer({
    store,
    send: async (request) => {
      if (viewing) {
        return lookingSync(request, {
          players: (r) => sendPlayers(hostId, r),
          view: (since) => fetchView(hostId, since),
        });
      }
      const host = knownHost(hostId);
      if (!host?.key) throw new Error('This device has no password for this host.');
      return sendSync(hostId, host.key, request);
    },
    onStatus: (status) => useBackgroundSync.setState(status),
    onApplied: (changes) => {
      if (changes.friends) void useFriends.getState().load();
      if (changes.bags) void usePreparedBags.getState().load();
      if (changes.settings !== undefined) useSettings.getState().applyRemote(changes.settings);
      const open = useGameStore.getState().game;
      if (open && changes.games.has(open.id)) void useGameStore.getState().reload();
      useBackgroundSync.setState((s) => ({ revision: s.revision + 1 }));
    },
  });

  running = syncer;
  store.onLocalChange = (soon) => syncer.request(soon ? OTHER_CHANGES_MS : GAME_IN_PLAY_MS);
  window.addEventListener('online', () => syncer.request());
  // Coming back to the app, or leaving it (the last chance to back up for a while).
  document.addEventListener('visibilitychange', () => syncer.request());
  setInterval(() => {
    if (document.visibilityState === 'visible') syncer.request();
  }, CHECK_MS);
  syncer.request();
}
