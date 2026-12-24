import { z } from 'zod';
import { getScript } from '../../data/scripts';
import { loggedEventSchema } from '../../engine/model/events';

/**
 * How a game is stored on the device. Only the event log is saved; the game state is rebuilt
 * from it. Bump the version (and add a migration below) whenever this shape changes, so games
 * saved by older versions of the app keep loading.
 */
export const SAVE_FORMAT_VERSION = 1;

export const savedGameSchema = z.object({
  formatVersion: z.literal(SAVE_FORMAT_VERSION),
  id: z.string().min(1),
  scriptId: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  events: z.array(loggedEventSchema).min(1),
});

export type SavedGame = z.infer<typeof savedGameSchema>;

export function savedScript(game: SavedGame) {
  const first = game.events[0]?.event;
  return getScript(game.scriptId, first?.type === 'GameCreated' ? first.customScript : undefined);
}

/**
 * Reads a stored game of any format version, upgrading it to the current one. Throws if it's
 * unreadable. Future migrations go here, oldest first, e.g.
 * `if (raw.formatVersion === 1) raw = migrateV1toV2(raw)`.
 */
export function readSavedGame(raw: unknown): SavedGame {
  const game = savedGameSchema.parse(raw);
  const first = game.events[0]?.event;
  if (
    (game.scriptId.startsWith('custom-') ||
      (first?.type === 'GameCreated' && first.customScript)) &&
    (first?.type !== 'GameCreated' || first.scriptId !== game.scriptId)
  )
    throw new Error('This game has a mismatched character sheet.');
  return game;
}
