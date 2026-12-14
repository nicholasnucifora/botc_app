import {
  MAX_DOCS_PER_SYNC,
  type SyncDoc,
  type SyncRequest,
  type SyncResponse,
} from '../../server/protocol';
import { withPeople } from '../engine/history/people';
import type { PersonRef } from '../engine/model/state';
import { newId } from './ids';
import type { Friend, LocalStore } from './persistence/db';
import type { SavedGame } from './persistence/saveFormat';
import { ApiError } from './sync';

/** A finished game going to the host it should have been started with. */
export interface Move {
  game: SavedGame;
  /** Who everyone in it is on the other host's players list, by place (see `placesIn`). */
  found: ReadonlyMap<string, PersonRef>;
  /** The ones who aren't on that list yet, to add to it. */
  joining: readonly Friend[];
}

/**
 * Moves a game, as if it had been played with the other host all along: it's in their previous
 * games and stats, with the people on their players list in it.
 *
 * This is the one thing that goes straight to the server (with `send`), so it needs a connection:
 * the game is saved with the other host there, and only then leaves this one (`from`). If that
 * doesn't work it throws, and the game is simply still here. Trying again is always safe.
 */
export async function moveGame(
  { game, found, joining }: Move,
  from: LocalStore,
  send: (request: SyncRequest) => Promise<SyncResponse>,
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const doc = (kind: 'friend' | 'game', data: Friend | SavedGame): SyncDoc => ({
    kind,
    id: data.id,
    updatedAt,
    deleted: false,
    data: JSON.stringify(data),
  });
  // The game itself keeps when it was last played. Only the server is told it's changed just now,
  // which brings it back even if it's been deleted there (moved here from there, and now back).
  const moved: SavedGame = { ...game, events: withPeople(game.events, found) };
  const docs = [...joining.map((f) => doc('friend', f)), doc('game', moved)];
  // As a device of its own, so every device using that host hears about it, this one included.
  const device = newId();
  for (let i = 0; i < docs.length; i += MAX_DOCS_PER_SYNC) {
    const { changes, rejected } = await send({
      device,
      since: Number.MAX_SAFE_INTEGER,
      changes: docs.slice(i, i + MAX_DOCS_PER_SYNC),
    });
    // Nothing's happened there since then, so all it can send back is something newer that won.
    if (changes.length > 0 || rejected.length > 0) {
      throw new ApiError(409, "It hasn't moved: there's a newer copy of this game there already.");
    }
  }
  await from.deleteGame(game.id);
}
