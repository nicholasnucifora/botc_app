import type { GameEvent } from '../engine/model/events';
import { SAVE_FORMAT_VERSION, type SavedGame } from './persistence/saveFormat';

/** Pure helpers for a saved game's event log. The store wraps these with state and saving. */

export function newGame(id: string, scriptId: string, at: string): SavedGame {
  return {
    formatVersion: SAVE_FORMAT_VERSION,
    id,
    scriptId,
    createdAt: at,
    updatedAt: at,
    events: [{ seq: 1, action: 1, at, event: { type: 'GameCreated', gameId: id, scriptId } }],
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
