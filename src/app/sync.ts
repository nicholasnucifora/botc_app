import {
  MAX_CHARS_PER_SYNC,
  MAX_DOCS_PER_SYNC,
  type PlayersRequest,
  type SyncRequest,
  type SyncResponse,
} from '../../server/protocol';
import { noRemoteChanges, type LocalStore, type RemoteChanges } from './persistence/db';

/**
 * Backs up what's changed on this device and fetches what's changed on others. Games are saved
 * on the device first, so nothing here ever holds up a game: if there's no connection it just
 * tries again later.
 */

/** idle: all done. offline: no connection. locked: the password changed. error: the server's. */
export type SyncState = 'idle' | 'syncing' | 'offline' | 'locked' | 'error';

export interface SyncStatus {
  state: SyncState;
  lastSyncedAt: number | null;
  /** Changes waiting to be backed up. */
  pending: number;
}

/** The server said no. A failed connection is any other kind of error. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** What went wrong, in words: the server's own message, or the connection. */
export function problemWith(err: unknown): string {
  return err instanceof ApiError
    ? err.message
    : "Can't reach the internet. Try again once you're online.";
}

/** This device's password for a host isn't right any more: it's been changed. */
export const passwordChanged = (err: unknown): boolean =>
  err instanceof ApiError && err.status === 401;

/** How the backing up is going, in words. It only warns about things that aren't backed up. */
export function backupMessage({ state, pending, lastSyncedAt }: SyncStatus): string {
  if (state === 'offline' || state === 'error') {
    if (pending === 0) return "Can't check for changes right now. Everything here is backed up.";
    return state === 'offline'
      ? "Saved on this device. It'll back up once you're online."
      : "Couldn't back up just now. It's all saved on this device, and it'll keep trying.";
  }
  if (pending > 0) return 'Backing up…';
  return state === 'syncing' && lastSyncedAt === null
    ? 'Checking for new games…'
    : '✓ Backed up online';
}

/**
 * A sync while just looking (no password): who's coming and players' photos go up, since they can
 * be changed without it (the server takes nothing else), then what anyone may see comes down.
 */
export async function lookingSync(
  request: SyncRequest,
  api: {
    players: (request: PlayersRequest) => Promise<unknown>;
    view: (since: number) => Promise<SyncResponse>;
  },
): Promise<SyncResponse> {
  const players = request.changes.filter((c) => c.kind === 'friend' && !c.deleted);
  if (players.length > 0) await api.players({ device: request.device, changes: players });
  return api.view(request.since);
}

/**
 * Sends what's changed on this device and takes in what's changed on others, until there's nothing
 * left to do. Throws if it can't: `applied` still says what came in before that.
 */
export async function syncNow(
  store: LocalStore,
  send: (request: SyncRequest) => Promise<SyncResponse>,
  applied: RemoteChanges = noRemoteChanges(),
): Promise<void> {
  const device = await store.deviceId();
  let more = true;
  while (more) {
    const changes = await store.pending(MAX_DOCS_PER_SYNC, MAX_CHARS_PER_SYNC);
    const response = await send({ device, since: await store.cursor(), changes });
    if (response.blockedStarts?.length) {
      for (const id of await store.rejectStarts(changes, response.blockedStarts))
        applied.games.add(id);
    }
    await store.markSent(changes, response.rejected);
    addChanges(applied, await store.applyRemote(response.changes, response.cursor));
    more = response.hasMore || (await store.pendingCount()) > 0;
  }
}

/** One failure could just be a blip: a phone takes a moment to reconnect when it wakes up. */
const BLIP_RETRY_MS = 3_000;
const FIRST_RETRY_MS = 30_000;
const LONGEST_RETRY_MS = 5 * 60_000;

export class Syncer {
  private readonly store: LocalStore;
  private readonly send: (request: SyncRequest) => Promise<SyncResponse>;
  private readonly onApplied: (changes: RemoteChanges) => void;
  private readonly onStatus: (status: SyncStatus) => void;
  private running = false;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private dueAt = Infinity;
  private failures = 0;
  private lastSyncedAt: number | null = null;
  private reported: SyncState = 'idle';

  constructor(deps: {
    store: LocalStore;
    send: (request: SyncRequest) => Promise<SyncResponse>;
    /** Told once a sync has brought in everything, so nothing sees half of it. */
    onApplied: (changes: RemoteChanges) => void;
    onStatus: (status: SyncStatus) => void;
  }) {
    this.store = deps.store;
    this.send = deps.send;
    this.onApplied = deps.onApplied;
    this.onStatus = deps.onStatus;
  }

  /** Syncs within this long: sooner, if one's already due sooner. */
  request(delayMs = 0): void {
    const due = Date.now() + delayMs;
    if (due >= this.dueAt) return;
    this.stop();
    this.dueAt = due;
    this.timer = setTimeout(() => {
      this.dueAt = Infinity;
      void this.run();
    }, delayMs);
  }

  /** Cancels a sync that's due. */
  stop(): void {
    clearTimeout(this.timer);
    this.dueAt = Infinity;
  }

  /** Syncs now, until there's nothing left to send or fetch. */
  async run(): Promise<void> {
    if (this.running) {
      this.again = true;
      return;
    }
    this.running = true;
    const applied = noRemoteChanges();
    // A problem stays on show until it's solved, not flickering back to "fine" with each try.
    if (this.reported === 'idle' || this.reported === 'syncing') await this.report('syncing');
    try {
      await syncNow(this.store, this.send, applied);
      this.failures = 0;
      this.lastSyncedAt = Date.now();
      await this.report('idle');
    } catch (err) {
      const status = err instanceof ApiError ? err.status : null;
      if (status === 401) {
        await this.report('locked');
      } else {
        this.failures++;
        // Once could be a blip, so try again soon, and only mention it if that fails too.
        if (this.failures > 1) await this.report(status === null ? 'offline' : 'error');
        this.request(
          this.failures === 1
            ? BLIP_RETRY_MS
            : Math.min(FIRST_RETRY_MS * 2 ** (this.failures - 2), LONGEST_RETRY_MS),
        );
      }
    }
    this.running = false;
    if (applied.games.size > 0 || applied.friends || applied.bags || applied.settings) {
      this.onApplied(applied);
    }
    if (this.again) {
      this.again = false;
      void this.run();
    }
  }

  private async report(state: SyncState): Promise<void> {
    this.reported = state;
    const pending = await this.store.pendingCount().catch(() => 0);
    this.onStatus({ state, lastSyncedAt: this.lastSyncedAt, pending });
  }
}

function addChanges(into: RemoteChanges, changes: RemoteChanges): void {
  for (const id of changes.games) into.games.add(id);
  into.friends ||= changes.friends;
  into.bags ||= changes.bags;
  if (changes.settings !== undefined) into.settings = changes.settings;
}
