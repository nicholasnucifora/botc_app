import type { GameEvent } from '../engine/model/events';
import { SAVE_FORMAT_VERSION, type SavedGame } from './persistence/saveFormat';

/** Pure helpers for a saved game's event log. The store wraps these with state and saving. */

/** A new game's log. `initial` events (e.g. laying out the seats) are part of creating it. */
export function newGame(
  id: string,
  scriptId: string,
  at: string,
  initial: readonly GameEvent[] = [],
): SavedGame {
  const events: GameEvent[] = [{ type: 'GameCreated', gameId: id, scriptId }, ...initial];
  return {
    formatVersion: SAVE_FORMAT_VERSION,
    id,
    scriptId,
    createdAt: at,
    updatedAt: at,
    events: events.map((event, i) => ({ seq: i + 1, action: 1, at, event })),
  };
}

/** Appends one Storyteller action (one or more events that undo together). */
export function appendAction(game: SavedGame, events: readonly GameEvent[], at: string): SavedGame {
  const last = game.events[game.events.length - 1]!;
  const action = last.action + 1;
  const logged = events.map((event, i) => ({ seq: last.seq + 1 + i, action, at, event }));
  return { ...game, updatedAt: at, events: [...game.events, ...logged] };
}

export function canUndo(game: SavedGame): boolean {
  return game.events[game.events.length - 1]!.action > 1;
}

/** Removes the last action. Never removes the game's creation. */
export function undoLastAction(game: SavedGame, at: string): SavedGame {
  if (!canUndo(game)) return game;
  const lastAction = game.events[game.events.length - 1]!.action;
  return { ...game, updatedAt: at, events: game.events.filter((e) => e.action !== lastAction) };
}
