import Dexie, { type EntityTable } from 'dexie';
import { readSavedGame, type SavedGame } from './saveFormat';

/** Rows are stored as written and validated on the way out (see readSavedGame). */
interface GameRow {
  id: string;
  updatedAt: string;
  [key: string]: unknown;
}

class StorytellerDb extends Dexie {
  games!: EntityTable<GameRow, 'id'>;

  constructor() {
    super('botc-storyteller');
    this.version(1).stores({ games: 'id, updatedAt' });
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
