import Dexie, { type EntityTable } from 'dexie';
import { z } from 'zod';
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
  /** Their photo, framed and shrunk (a JPEG data URL). Shown on the circle when roles aren't. */
  photo: z.string().optional(),
});
export type Friend = z.infer<typeof friendSchema>;

/**
 * A bag of characters prepared ahead of time for a script and a number of players (see
 * engine/setup/preparedBags.ts).
 */
export const preparedBagSchema = z.object({
  id: z.string().min(1),
  scriptId: z.string().min(1),
  playerCount: z.number().int().min(1),
  characterIds: z.array(z.string().min(1)),
  drunkBelieves: z.string().min(1).nullable(),
  createdAt: z.string(),
  /** The game it was used in, if any (it's gone once that game is over). */
  usedBy: z.string().min(1).nullable(),
});
export type PreparedBag = z.infer<typeof preparedBagSchema>;

class StorytellerDb extends Dexie {
  games!: EntityTable<GameRow, 'id'>;
  friends!: EntityTable<Friend, 'id'>;
  bags!: EntityTable<PreparedBag, 'id'>;

  constructor() {
    super('botc-storyteller');
    // Never edit an existing version: add a new one, so installed apps upgrade in place.
    this.version(1).stores({ games: 'id, updatedAt' });
    this.version(2).stores({ games: 'id, updatedAt', friends: 'id' });
    this.version(3).stores({ games: 'id, updatedAt', friends: 'id', bags: 'id, scriptId' });
  }
}

const db = new StorytellerDb();

export async function putGame(game: SavedGame): Promise<void> {
  await db.games.put(game);
}

export async function getGame(id: string): Promise<SavedGame | undefined> {
  const row = await db.games.get(id);
  return row ? readSavedGame(row) : undefined;
}

export async function deleteGame(id: string): Promise<void> {
  await db.games.delete(id);
}

export interface GameListing {
  game?: SavedGame;
  /** Set when a stored game couldn't be read, so it can be shown (and deleted) rather than hidden. */
  error?: string;
  id: string;
  updatedAt: string;
}

/** All saved games, newest first. */
export async function listGames(): Promise<GameListing[]> {
  const rows = await db.games.orderBy('updatedAt').reverse().toArray();
  return rows.map((row) => {
    try {
      return { id: row.id, updatedAt: row.updatedAt, game: readSavedGame(row) };
    } catch (err) {
      return { id: row.id, updatedAt: row.updatedAt, error: (err as Error).message };
    }
  });
}

export async function listFriends(): Promise<Friend[]> {
  const rows = await db.friends.toArray();
  return rows.flatMap((row) => {
    const parsed = friendSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function putFriend(friend: Friend): Promise<void> {
  await db.friends.put(friend);
}

export async function deleteFriend(id: string): Promise<void> {
  await db.friends.delete(id);
}

export async function listPreparedBags(): Promise<PreparedBag[]> {
  const rows = await db.bags.toArray();
  return rows.flatMap((row) => {
    const parsed = preparedBagSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function putPreparedBag(bag: PreparedBag): Promise<void> {
  await db.bags.put(bag);
}

export async function deletePreparedBag(id: string): Promise<void> {
  await db.bags.delete(id);
}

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
