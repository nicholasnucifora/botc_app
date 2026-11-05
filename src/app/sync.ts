import {
  MAX_CHARS_PER_SYNC,
  MAX_DOCS_PER_SYNC,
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
    await this.report('syncing');
    try {
      const device = await this.store.deviceId();
      let more = true;
      while (more) {
        const changes = await this.store.pending(MAX_DOCS_PER_SYNC, MAX_CHARS_PER_SYNC);
        const response = await this.send({
          device,
          since: await this.store.cursor(),
          changes,
        });
        await this.store.markSent(changes, response.rejected);
        addChanges(applied, await this.store.applyRemote(response.changes, response.cursor));
        more = response.hasMore || (await this.store.pendingCount()) > 0;
      }
      this.failures = 0;
      this.lastSyncedAt = Date.now();
      await this.report('idle');
    } catch (err) {
      const status = err instanceof ApiError ? err.status : null;
      if (status === 401) {
        await this.report('locked');
      } else {
        await this.report(status === null ? 'offline' : 'error');
        this.request(Math.min(FIRST_RETRY_MS * 2 ** this.failures, LONGEST_RETRY_MS));
        this.failures++;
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
