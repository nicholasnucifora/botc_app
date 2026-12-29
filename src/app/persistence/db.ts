import Dexie, { liveQuery, type EntityTable } from 'dexie';
import { z } from 'zod';
import type { DocKind, SyncDoc } from '../../../server/protocol';
import {
  customScriptSchema,
  librarySheetSchema,
  matchesSheet,
  type LibrarySheet,
} from '../../data/scripts/custom';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { stormChoices } from '../../engine/characters/storyteller/stormCatcher';
import { withSupplement, validSupplement } from '../../engine/setup/bootlegger';
import { bootleggerSchema, outsiderChoicesSchema, type MvpChoice } from '../../engine/model/events';
import { replay } from '../../engine/reducer';
import { appendAction } from '../gameLog';
import { currentHostId, LOCAL_HOST, viewingOnly } from '../hostSession';
import { newId } from '../ids';
import { readSavedGame, type SavedGame } from './saveFormat';

/** Rows are stored as written and validated on the way out (see readSavedGame). */
interface GameRow {
  id: string;
  updatedAt: string;
  [key: string]: unknown;
}

/** Someone on the friends list: the people the Storyteller usually plays with. */
export const friendSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Playing tonight. Active friends fill the seats of a new game. */
  active: z.boolean(),
  addedAt: z.string(),
  /**
   * Their photo, framed and shrunk (a JPEG data URL). Shown on the circle when roles aren't.
   * Anything else is ignored: these can arrive from other devices now.
   */
  photo: z
    .string()
    .regex(/^data:image\//)
    .optional()
    .catch(undefined),
});
export type Friend = z.infer<typeof friendSchema>;

/** Whether two names are the same person's, however they were typed. */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * A bag of characters prepared ahead of time for a script and a number of players (see
 * engine/setup/preparedBags.ts).
 */
export const preparedBagSchema = z
  .object({
    bootlegger: bootleggerSchema.optional(),
    stormCatcher: z.string().min(1).optional(),
    outsiderChoices: outsiderChoicesSchema.optional().catch(undefined),
    id: z.string().min(1),
    scriptId: z.string().min(1),
    customScript: customScriptSchema.optional(),
    playerCount: z.number().int().min(1),
    characterIds: z.array(z.string().min(1)),
    drunkBelieves: z.string().min(1).nullable(),
    /** Fabled and Loric for the game (bags from before this have none). */
    storytellerCharacters: z.array(z.string().min(1)).default([]).catch([]),
    /** The Demon's bluffs, if they were chosen too (bags from before this have none). */
    bluffs: z.array(z.string().min(1)).max(3).default([]).catch([]),
    /** The Fortune Teller's red herring as a character in the bag (bags from before this have none). */
    redHerring: z.string().min(1).nullable().default(null).catch(null),
    createdAt: z.string(),
    /** The game it was used in, if any (it's gone once that game is over). */
    usedBy: z.string().min(1).nullable(),
    /**
     * The Storyteller who prepared it (their id on the friends list): nobody else gets to see it.
     * Null for a bag from before bags had owners, which stays hidden until it's given one.
     */
    preparedBy: z.string().min(1).nullable().catch(null),
  })
  .refine(matchesSheet)
  .refine(
    (bag) =>
      !bag.bootlegger ||
      (bag.storytellerCharacters.includes('bootlegger') &&
        validSupplement(bag.scriptId, bag.bootlegger, bag.customScript)),
  )
  .refine((bag) => {
    if (!bag.stormCatcher) return true;
    const script = bag.customScript ?? SCRIPT_LISTINGS.find((s) => s.id === bag.scriptId)?.script;
    return (
      !!script &&
      bag.storytellerCharacters.includes('stormcatcher') &&
      stormChoices(withSupplement(script, bag.bootlegger)).includes(bag.stormCatcher)
    );
  });
export type PreparedBag = z.infer<typeof preparedBagSchema>;

/** Something changed on this device that the server hasn't got yet. */
interface OutboxEntry {
  /** See `docKey`. */
  key: string;
  kind: DocKind;
  id: string;
  updatedAt: string;
  deleted: boolean;
  /** The server turned it down (too big), so it isn't sent again. */
  rejected?: boolean;
  starting?: boolean;
}

interface MetaRow {
  key: string;
  value: unknown;
}

const docKey = (kind: DocKind, id: string) => `${kind}:${id}`;

class StorytellerDb extends Dexie {
  games!: EntityTable<GameRow, 'id'>;
  friends!: EntityTable<Friend, 'id'>;
  bags!: EntityTable<PreparedBag, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'key'>;
  meta!: EntityTable<MetaRow, 'key'>;
  /** Games whose latest version came from another device. */
  remoteGames!: EntityTable<{ id: string }, 'id'>;

  constructor(name: string) {
    super(name);
    // Never edit an existing version: add a new one, so installed apps upgrade in place.
    this.version(1).stores({ games: 'id, updatedAt' });
    this.version(2).stores({ games: 'id, updatedAt', friends: 'id' });
    this.version(3).stores({ games: 'id, updatedAt', friends: 'id', bags: 'id, scriptId' });
    this.version(4).stores({
      games: 'id, updatedAt',
      friends: 'id',
      bags: 'id, scriptId',
      outbox: 'key, updatedAt',
      meta: 'key',
      remoteGames: 'id',
    });
  }
}

/** Where everything was saved before hosts existed, and where "this phone only" still saves. */
export const LEGACY_DB_NAME = 'botc-storyteller';

/**
 * Where a host's things are kept on this device. Looking without the password keeps what's seen
 * somewhere else, so it never mixes with the host's own data here.
 */
export function dbNameFor(hostId: string, viewing = false): string {
  if (hostId === LOCAL_HOST) return LEGACY_DB_NAME;
  return viewing ? `${LEGACY_DB_NAME}-view-${hostId}` : `${LEGACY_DB_NAME}-${hostId}`;
}

export interface GameListing {
  game?: SavedGame;
  /** Set when a stored game couldn't be read, so it can be shown (and deleted) rather than hidden. */
  error?: string;
  id: string;
  updatedAt: string;
}

/** What a sync brought in from other devices. */
export interface RemoteChanges {
  /** The games that changed or went. */
  games: Set<string>;
  friends: boolean;
  bags: boolean;
  /** The settings, if they changed. */
  settings: unknown;
}

export const noRemoteChanges = (): RemoteChanges => ({
  games: new Set(),
  friends: false,
  bags: false,
  settings: undefined,
});

/**
 * One host's saved things on this device. Every change also goes in the outbox, in the same
 * step, so it reaches the server whenever there's next a connection: games never wait for one.
 */
export class LocalStore {
  private readonly db: StorytellerDb;
  /** Told about changes made on this device. `soon`: not worth waiting to back up. */
  onLocalChange: ((soon: boolean) => void) | null = null;

  constructor(name: string) {
    this.db = new StorytellerDb(name);
  }

  close(): void {
    this.db.close();
  }

  private async queue(kind: DocKind, id: string, updatedAt: string, deleted: boolean) {
    await this.db.outbox.put({ key: docKey(kind, id), kind, id, updatedAt, deleted });
  }

  /** Read and insert under the same write lock. This also covers two tabs and
   * a game arriving between choosing a script and confirming the Storyteller. */
  async startGame(game: SavedGame): Promise<boolean> {
    if (viewingOnly()) return false;
    const { games, outbox } = this.db;
    const started = await this.db.transaction('rw', games, outbox, async () => {
      const all = await this.listGames();
      if (all.some((g) => !g.game || !g.game.events.some((e) => e.event.type === 'GameEnded')))
        return false;
      await games.add(game);
      await outbox.put({
        key: docKey('game', game.id),
        kind: 'game',
        id: game.id,
        updatedAt: game.updatedAt,
        deleted: false,
        starting: true,
      });
      return true;
    });
    if (started) this.onLocalChange?.(true);
    return started;
  }

  /** Give a connected host's first sync a chance to catch a simultaneous start
   * before entering setup. No connection is required to play. */
  async checkStart(id: string): Promise<boolean> {
    const key = docKey('game', id);
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timeout);
        subscription.unsubscribe();
        resolve();
      };
      const timeout = setTimeout(finish, 2000);
      const subscription = liveQuery(() => this.db.outbox.get(key)).subscribe({
        next: (entry) => {
          if (!entry?.starting) finish();
        },
        error: finish,
      });
    });
    return !!(await this.db.games.get(id));
  }

  async putGame(game: SavedGame, existingOnly = false): Promise<void> {
    const { games, outbox, remoteGames } = this.db;
    await this.db.transaction('rw', games, outbox, remoteGames, async () => {
      // A tab left on setup must not recreate it after another tab cancelled
      // it and started a different game here.
      if (existingOnly && !(await games.where('id').equals(game.id).count()))
        throw new Error(
          'This game is no longer here. Return to Home to check the game in progress.',
        );
      await games.put(game);
      await remoteGames.delete(game.id);
      await this.queue('game', game.id, game.updatedAt, false);
    });
    // A game in play changes constantly, so it's backed up now and then, not on every tap.
    const last = game.events.at(-1)?.event.type;
    this.onLocalChange?.(last === 'GameEnded' || last === 'MvpSet');
  }

  /** Record a later decision without taking over the game from the device that ran it.
   * Check and append together so a review can't undo a newer choice or restore a deleted game. */
  async setPastMvp(reviewed: SavedGame, choice: MvpChoice): Promise<SavedGame> {
    if (viewingOnly()) throw new Error('Only the Storyteller can choose an MVP.');
    return this.updateReview(reviewed, (game, at) => appendAction(game, [choice], at));
  }

  /** A name typed for this game joins this location's roster only after confirmation. */
  async setPastStoryteller(reviewed: SavedGame, choice: Friend | string): Promise<SavedGame> {
    if (viewingOnly()) throw new Error('Only a host can record a Storyteller.');
    return this.updateReview(reviewed, async (game, at) => {
      const state = replay(game.events.map((e) => e.event));
      if (!state.result) throw new Error('This game is still in progress.');
      if (state.storyteller) throw new Error('This game already has a Storyteller.');
      const friends = await this.listFriends();
      let person: Friend;
      if (typeof choice === 'string') {
        const name = choice.trim();
        if (!name || friends.some((f) => sameName(f.name, name)))
          throw new Error('Check the players list and choose again.');
        person = { id: newId(), name, active: false, addedAt: at };
        await this.db.friends.add(person);
        await this.queue('friend', person.id, at, false);
      } else {
        const found = friends.find((f) => f.id === choice.id && f.name === choice.name);
        if (!found) throw new Error('The players list changed. Choose again.');
        person = found;
      }
      return appendAction(
        game,
        [{ type: 'StorytellerSet', rosterId: person.id, name: person.name, recordedLater: true }],
        at,
      );
    });
  }

  private async updateReview(
    reviewed: SavedGame,
    change: (game: SavedGame, at: string) => SavedGame | Promise<SavedGame>,
  ): Promise<SavedGame> {
    const { games, outbox, friends } = this.db;
    const updated = await this.db.transaction('rw', games, outbox, friends, async () => {
      const game = await this.getGame(reviewed.id);
      if (
        !game ||
        game.updatedAt !== reviewed.updatedAt ||
        game.events.length !== reviewed.events.length
      )
        throw new Error('This game changed. Open the review again.');
      const next = await change(game, new Date().toISOString());
      replay(next.events.map((e) => e.event));
      await games.put(next);
      await this.queue('game', next.id, next.updatedAt, false);
      return next;
    });
    this.onLocalChange?.(true);
    return updated;
  }

  async getGame(id: string): Promise<SavedGame | undefined> {
    const row = await this.db.games.get(id);
    return row ? readSavedGame(row) : undefined;
  }

  async deleteGame(id: string): Promise<void> {
    const { games, outbox, remoteGames } = this.db;
    await this.db.transaction('rw', games, outbox, remoteGames, async () => {
      await games.delete(id);
      await remoteGames.delete(id);
      await this.queue('game', id, new Date().toISOString(), true);
    });
    this.onLocalChange?.(true);
  }

  /** All saved games, newest first. */
  async listGames(): Promise<GameListing[]> {
    const rows = await this.db.games.orderBy('updatedAt').reverse().toArray();
    return rows.map((row) => {
      try {
        return { id: row.id, updatedAt: row.updatedAt, game: readSavedGame(row) };
      } catch (err) {
        return { id: row.id, updatedAt: row.updatedAt, error: (err as Error).message };
      }
    });
  }

  /** The games whose latest version came from another device. */
  async remoteGameIds(): Promise<Set<string>> {
    return new Set((await this.db.remoteGames.toArray()).map((g) => g.id));
  }

  async listFriends(): Promise<Friend[]> {
    const rows = await this.db.friends.toArray();
    return rows.flatMap((row) => {
      const parsed = friendSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
  }

  async putFriend(friend: Friend): Promise<void> {
    const { friends, outbox } = this.db;
    await this.db.transaction('rw', friends, outbox, async () => {
      await friends.put(friend);
      await this.queue('friend', friend.id, new Date().toISOString(), false);
    });
    this.onLocalChange?.(true);
  }

  async deleteFriend(id: string): Promise<void> {
    const { friends, outbox } = this.db;
    await this.db.transaction('rw', friends, outbox, async () => {
      await friends.delete(id);
      await this.queue('friend', id, new Date().toISOString(), true);
    });
    this.onLocalChange?.(true);
  }

  /** Independent documents so two Storytellers can add sheets offline without replacing one another's library. */
  async listScripts(): Promise<LibrarySheet[]> {
    const entries = await this.db.meta.where('key').startsWith('script:').toArray();
    return entries
      .flatMap(({ key, value }) => {
        const parsed = librarySheetSchema.safeParse(value);
        return parsed.success && key === docKey('script', parsed.data.id) ? [parsed.data] : [];
      })
      .sort(
        (a, b) => (a.addedAt ?? '').localeCompare(b.addedAt ?? '') || a.name.localeCompare(b.name),
      );
  }

  async putScript(sheet: LibrarySheet): Promise<void> {
    const value = librarySheetSchema.parse(sheet);
    const { meta, outbox } = this.db;
    await this.db.transaction('rw', meta, outbox, async () => {
      const key = docKey('script', value.id);
      const old = librarySheetSchema.safeParse((await meta.get(key))?.value);
      if (old.success) value.addedAt = old.data.addedAt;
      else {
        // Keep a strict order even on two quick saves with the same clock tick.
        const last = (await this.listScripts()).at(-1)?.addedAt;
        value.addedAt = new Date(
          Math.max(Date.now(), last ? Date.parse(last) + 1 : 0),
        ).toISOString();
      }
      await meta.put({ key, value });
      await this.queue('script', value.id, new Date().toISOString(), false);
    });
    this.onLocalChange?.(true);
  }

  async listPreparedBags(): Promise<PreparedBag[]> {
    const rows = await this.db.bags.toArray();
    return rows.flatMap((row) => {
      const parsed = preparedBagSchema.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
  }

  async putPreparedBag(bag: PreparedBag): Promise<void> {
    const { bags, outbox } = this.db;
    await this.db.transaction('rw', bags, outbox, async () => {
      await bags.put(bag);
      await this.queue('bag', bag.id, new Date().toISOString(), false);
    });
    this.onLocalChange?.(true);
  }

  async deletePreparedBag(id: string): Promise<void> {
    const { bags, outbox } = this.db;
    await this.db.transaction('rw', bags, outbox, async () => {
      await bags.delete(id);
      await this.queue('bag', id, new Date().toISOString(), true);
    });
    this.onLocalChange?.(true);
  }

  /** The host's settings, to back up (the app itself reads them from localStorage). */
  async saveSettings(settings: unknown): Promise<void> {
    const { meta, outbox } = this.db;
    await this.db.transaction('rw', meta, outbox, async () => {
      await meta.put({ key: 'settings', value: settings });
      await this.queue('settings', 'settings', new Date().toISOString(), false);
    });
    this.onLocalChange?.(true);
  }

  /**
   * Before the Storyteller was someone on the friends list, one person typed their name in, and
   * every prepared bag was theirs. They go on the list (not playing) unless they're on it
   * already, and those bags become theirs. Returns their id, or null if no name was given.
   */
  async adoptStoryteller(name: string): Promise<string | null> {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const friends = await this.listFriends();
    let friend = friends.find((f) => sameName(f.name, trimmed));
    if (!friend) {
      friend = { id: newId(), name: trimmed, active: false, addedAt: new Date().toISOString() };
      await this.putFriend(friend);
    }
    for (const bag of await this.listPreparedBags()) {
      if (bag.preparedBy === null) await this.putPreparedBag({ ...bag, preparedBy: friend.id });
    }
    return friend.id;
  }

  async counts(): Promise<{ games: number; friends: number; bags: number }> {
    const [games, friends, bags] = await Promise.all([
      this.db.games.count(),
      this.db.friends.count(),
      this.db.bags.count(),
    ]);
    return { games, friends, bags };
  }

  /**
   * This device, as far as this host's data goes. It's kept with the data, so a device that's
   * lost its data counts as a new one and gets everything back.
   */
  async deviceId(): Promise<string> {
    const saved = await this.db.meta.get('device');
    if (typeof saved?.value === 'string') return saved.value;
    const id = newId();
    await this.db.meta.put({ key: 'device', value: id });
    return id;
  }

  /** How far through the server's changes this device has got. */
  async cursor(): Promise<number> {
    const saved = await this.db.meta.get('cursor');
    return typeof saved?.value === 'number' ? saved.value : 0;
  }

  async pendingCount(): Promise<number> {
    return this.db.outbox.filter((e) => !e.rejected).count();
  }

  /** The next changes to send, oldest first, up to these limits (but always at least one). */
  async pending(maxDocs: number, maxChars: number): Promise<SyncDoc[]> {
    const entries = await this.db.outbox
      .orderBy('updatedAt')
      .filter((e) => !e.rejected)
      .limit(maxDocs)
      .toArray();
    const docs: SyncDoc[] = [];
    let chars = 0;
    for (const { key, kind, id, updatedAt, deleted, starting } of entries) {
      const data = deleted ? null : await this.readDoc(kind, id);
      if (!deleted && data === null) {
        // It went from under us (another device deleted it): nothing to send.
        await this.db.outbox.delete(key);
        continue;
      }
      chars += data?.length ?? 0;
      if (docs.length > 0 && chars > maxChars) break;
      docs.push({ kind, id, updatedAt, deleted, data, ...(starting && { starting: true }) });
    }
    return docs;
  }

  private async readDoc(kind: DocKind, id: string): Promise<string | null> {
    const { games, friends, bags, meta } = this.db;
    const row =
      kind === 'game'
        ? await games.get(id)
        : kind === 'friend'
          ? await friends.get(id)
          : kind === 'bag'
            ? await bags.get(id)
            : (await meta.get(kind === 'script' ? docKey(kind, id) : 'settings'))?.value;
    return row === undefined ? null : JSON.stringify(row);
  }

  /** Only discard a rejected, untouched first insert. An offline game with
   * player actions is an ordinary save and must never be discarded. */
  async rejectStarts(sent: readonly SyncDoc[], ids: readonly string[]): Promise<string[]> {
    const { games, outbox } = this.db;
    return this.db.transaction('rw', games, outbox, async () => {
      const refused: string[] = [];
      for (const doc of sent) {
        if (!doc.starting || !ids.includes(doc.id)) continue;
        const key = docKey('game', doc.id);
        const entry = await outbox.get(key);
        if (!entry?.starting || entry.updatedAt !== doc.updatedAt) continue;
        await games.delete(doc.id);
        await outbox.delete(key);
        refused.push(doc.id);
      }
      return refused;
    });
  }

  /** The server has these now, unless they've changed again since they were sent. */
  async markSent(
    docs: readonly SyncDoc[],
    rejected: ReadonlyArray<{ kind: DocKind; id: string }>,
  ): Promise<void> {
    const refused = new Set(rejected.map((r) => docKey(r.kind, r.id)));
    await this.db.transaction('rw', this.db.outbox, async () => {
      for (const doc of docs) {
        const key = docKey(doc.kind, doc.id);
        const entry = await this.db.outbox.get(key);
        if (!entry || entry.updatedAt !== doc.updatedAt) continue;
        if (refused.has(key)) await this.db.outbox.update(key, { rejected: true });
        else await this.db.outbox.delete(key);
      }
    });
  }

  /**
   * Takes in changes from other devices, without sending them back. A newer change here that's
   * still waiting to go wins, as it will on the server.
   */
  async applyRemote(docs: readonly SyncDoc[], cursor: number): Promise<RemoteChanges> {
    const changes = noRemoteChanges();
    const { games, friends, bags, outbox, meta, remoteGames } = this.db;
    await this.db.transaction('rw', [games, friends, bags, outbox, meta, remoteGames], async () => {
      for (const doc of docs) {
        const key = docKey(doc.kind, doc.id);
        const mine = await outbox.get(key);
        if (mine && !mine.rejected && mine.updatedAt >= doc.updatedAt) continue;
        if (mine) await outbox.delete(key);
        await this.writeRemote(doc, changes);
      }
      await meta.put({ key: 'cursor', value: cursor });
    });
    return changes;
  }

  private async writeRemote(doc: SyncDoc, changes: RemoteChanges): Promise<void> {
    const { games, friends, bags, meta, remoteGames } = this.db;
    const row = doc.deleted ? null : parseRow(doc);
    if (!doc.deleted && row === null) return;
    switch (doc.kind) {
      case 'game':
        changes.games.add(doc.id);
        if (row === null) {
          await games.delete(doc.id);
          await remoteGames.delete(doc.id);
        } else {
          await games.put({ updatedAt: doc.updatedAt, ...row, id: doc.id });
          await remoteGames.put({ id: doc.id });
        }
        return;
      case 'friend':
        changes.friends = true;
        if (row === null) await friends.delete(doc.id);
        else await friends.put({ ...(row as Friend), id: doc.id });
        return;
      case 'bag':
        changes.bags = true;
        if (row === null) await bags.delete(doc.id);
        else await bags.put({ ...(row as PreparedBag), id: doc.id });
        return;
      case 'script': {
        const key = docKey('script', doc.id);
        if (row === null) await meta.delete(key);
        else {
          const parsed = librarySheetSchema.safeParse(row);
          if (parsed.success && parsed.data.id === doc.id)
            await meta.put({ key, value: parsed.data });
        }
        return;
      }
      case 'settings':
        if (row !== null) {
          changes.settings = row;
          await meta.put({ key: 'settings', value: row });
        }
        return;
    }
  }
}

function parseRow(doc: SyncDoc): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(doc.data ?? 'null');
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The current host's things on this device. */
export const store = new LocalStore(dbNameFor(currentHostId() ?? LOCAL_HOST, viewingOnly()));

export const updateGame = (game: SavedGame) => store.putGame(game, true);
export const getGame = (id: string) => store.getGame(id);
export const deleteGame = (id: string) => store.deleteGame(id);
export const listGames = () => store.listGames();
export const listFriends = () => store.listFriends();
export const putFriend = (friend: Friend) => store.putFriend(friend);
export const deleteFriend = (id: string) => store.deleteFriend(id);
export const listPreparedBags = () => store.listPreparedBags();
export const putPreparedBag = (bag: PreparedBag) => store.putPreparedBag(bag);
export const deletePreparedBag = (id: string) => store.deletePreparedBag(id);

/**
 * Asks the browser not to clear the app's storage when the phone is low on space. Without
 * this, Android may evict saved games. Silently does nothing where unsupported.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Not available (e.g. plain http during development). Games still save.
  }
}
