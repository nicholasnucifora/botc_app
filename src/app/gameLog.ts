import { playedGame, type PlayedGame } from '../engine/history/stats';
import type { GameEvent } from '../engine/model/events';
import { SAVE_FORMAT_VERSION, type SavedGame } from './persistence/saveFormat';

/** Pure helpers for a saved game's event log. The store wraps these with state and saving. */

/** A new game's log. `initial` events (e.g. laying out the seats) are part of creating it. */
export function newGame(
  id: string,
  selection: string | import('../data/scripts/custom').CustomScript,
  at: string,
  initial: readonly GameEvent[] = [],
): SavedGame {
  const scriptId = typeof selection === 'string' ? selection : selection.id;
  const events: GameEvent[] = [
    {
      type: 'GameCreated',
      gameId: id,
      scriptId,
      ...(typeof selection !== 'string' && { customScript: selection }),
    },
    ...initial,
  ];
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

/** A permanent review credit is independent of play and never an Undo target. */
function lastUndoable(game: SavedGame): number {
  return game.events.findLast(
    ({ event }) => event.type !== 'StorytellerSet' || !event.recordedLater,
  )!.action;
}

export function canUndo(game: SavedGame): boolean {
  return lastUndoable(game) > 1;
}

/** Removes the last action. Never removes the game's creation. */
export function undoLastAction(game: SavedGame, at: string): SavedGame {
  const action = lastUndoable(game);
  if (action <= 1) return game;
  const events = game.events.filter((e) => e.action !== action);
  // A later credit can be left after the removed action. Keep positions consecutive.
  const last = events.at(-1)!;
  if (last.action > action) events[events.length - 1] = { ...last, seq: events.length, action };
  return { ...game, updatedAt: at, events };
}

/** A later MVP decision doesn't make an old seating tonight's most recent one. */
export function lastPlayedAt(game: SavedGame): number {
  return Date.parse(
    game.events.findLast((e) => e.event.type === 'GameEnded')?.at ?? game.updatedAt,
  );
}

/** When the game started, as its first night began (ms since 1970). Null before that. */
export function gameStart(game: SavedGame): number | null {
  const start = game.events.find((e) => e.event.type === 'NightStarted')?.at;
  return start ? Date.parse(start) : null;
}

/**
 * How long the game has been going: from the first night to the end (or `now`, while it's still
 * being played). Null before the first night.
 */
export function gameDuration(game: SavedGame, now: number): number | null {
  const start = gameStart(game);
  if (start === null) return null;
  const end = game.events.find((e) => e.event.type === 'GameEnded')?.at;
  return Math.max(0, (end ? Date.parse(end) : now) - start);
}

/** A finished game, summed up. Null if it isn't over, or the save is damaged. */
export function finishedGame(game: SavedGame): PlayedGame | null {
  const ended = game.events.findLast((e) => e.event.type === 'GameEnded');
  if (!ended) return null;
  try {
    const endedAt = Date.parse(ended.at);
    return playedGame({
      id: game.id,
      events: game.events.map((e) => e.event),
      endedAt,
      duration: gameDuration(game, endedAt),
      eventTime: (index) => Date.parse(game.events[index]!.at),
    });
  } catch {
    return null;
  }
}

/** A time of day, as the phone shows them: "7:42 pm". */
export function formatTimeOfDay(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** "47m", "1h 05m". */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}
