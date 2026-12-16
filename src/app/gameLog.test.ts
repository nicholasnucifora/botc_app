import { describe, expect, it } from 'vitest';
import { replay } from '../engine/reducer';
import {
  appendAction,
  canUndo,
  finishedGame,
  formatDuration,
  gameDuration,
  gameStart,
  lastPlayedAt,
  newGame,
  undoLastAction,
} from './gameLog';
import { readSavedGame } from './persistence/saveFormat';

const T = '2026-10-05T10:00:00.000Z';

describe('game log', () => {
  it('a new game can be saved, read back and replayed', () => {
    const game = newGame('g1', 'trouble-brewing', T);
    const read = readSavedGame(JSON.parse(JSON.stringify(game)));
    expect(replay(read.events.map((e) => e.event)).scriptId).toBe('trouble-brewing');
    expect(canUndo(game)).toBe(false);
  });

  it('undo removes a whole multi-event action, and only that action', () => {
    let game = newGame('g1', 'trouble-brewing', T);
    game = appendAction(
      game,
      [{ type: 'PlayerSeated', playerId: 'a', name: 'A', seatIndex: 0 }],
      T,
    );
    game = appendAction(
      game,
      [
        { type: 'PlayerSeated', playerId: 'b', name: 'B', seatIndex: 1 },
        { type: 'CharacterAssigned', playerId: 'b', characterId: 'chef' },
      ],
      T,
    );
    expect(game.events.map((e) => e.seq)).toEqual([1, 2, 3, 4]);

    const undone = undoLastAction(game, T);
    expect(replay(undone.events.map((e) => e.event)).seating).toEqual(['a']);
    const twice = undoLastAction(undone, T);
    expect(twice.events).toHaveLength(1);
    expect(undoLastAction(twice, T)).toBe(twice); // creation can't be undone
  });

  it('rejects saved data that is not a valid game', () => {
    expect(() => readSavedGame({ id: 'x' })).toThrow();
    const game = newGame('g1', 'trouble-brewing', T);
    const corrupt = { ...game, events: [{ ...game.events[0], event: { type: 'Nonsense' } }] };
    expect(() => readSavedGame(corrupt)).toThrow();
  });

  it('times the game from the first night to the end', () => {
    let game = newGame('g1', 'trouble-brewing', T);
    expect(gameDuration(game, Date.parse(T))).toBeNull();
    game = appendAction(game, [{ type: 'NightStarted', night: 1 }], '2026-10-05T10:05:00.000Z');
    expect(gameDuration(game, Date.parse('2026-10-05T10:52:00.000Z'))).toBe(47 * 60_000);
    game = appendAction(
      game,
      [{ type: 'GameEnded', winner: 'good', reason: 'test' }],
      '2026-10-05T11:10:00.000Z',
    );
    // Stopped at the end, however late it is now.
    expect(formatDuration(gameDuration(game, Date.parse('2026-10-06T00:00:00.000Z'))!)).toBe(
      '1h 05m',
    );
  });

  it('started when its first night did: not when it was set up, or at any night after', () => {
    let game = newGame('g1', 'trouble-brewing', T);
    expect(gameStart(game)).toBeNull();
    game = appendAction(game, [{ type: 'NightStarted', night: 1 }], '2026-10-05T10:05:00.000Z');
    game = appendAction(game, [{ type: 'DawnReached', night: 1 }], '2026-10-05T10:15:00.000Z');
    game = appendAction(game, [{ type: 'NightStarted', night: 2 }], '2026-10-05T10:40:00.000Z');
    expect(gameStart(game)).toBe(Date.parse('2026-10-05T10:05:00.000Z'));
  });

  it('sums up finished games, leaving out unfinished and damaged ones', () => {
    const started = appendAction(
      newGame('g1', 'trouble-brewing', T),
      [{ type: 'NightStarted', night: 1 }],
      '2026-10-05T10:05:00.000Z',
    );
    expect(finishedGame(started)).toBeNull();
    const ended = appendAction(
      started,
      [{ type: 'GameEnded', winner: 'good', reason: 'test' }],
      '2026-10-05T11:10:00.000Z',
    );
    expect(finishedGame(ended)).toMatchObject({
      id: 'g1',
      scriptId: 'trouble-brewing',
      winner: 'good',
      endedAt: Date.parse('2026-10-05T11:10:00.000Z'),
      duration: 65 * 60_000,
    });
    // Without its first event the log can't be replayed.
    expect(finishedGame({ ...ended, events: ended.events.slice(1) })).toBeNull();
  });
});

it('counts time at the table through deaths, late joins and early departures, stopping at Game over', () => {
  const at = (mins: number) => new Date(Date.parse(T) + mins * 60000).toISOString();
  let game = newGame('g', 'trouble-brewing', T, [
    { type: 'StorytellerSet', rosterId: 'sam', name: 'Sam' },
    { type: 'PlayerSeated', playerId: 'ben', name: 'Ben', seatIndex: 0 },
    { type: 'PlayerSeated', playerId: 'pia', name: 'Pia', seatIndex: 1 },
    { type: 'NightStarted', night: 1 },
  ]);
  game = appendAction(
    game,
    [
      { type: 'DawnReached', night: 1 },
      { type: 'Executed', playerId: 'pia' },
    ],
    at(10),
  );
  game = appendAction(
    game,
    [
      { type: 'PlayerSeated', playerId: 'kai', name: 'Kai', seatIndex: 2 },
      { type: 'CharacterAssigned', playerId: 'kai', characterId: 'matron' },
    ],
    at(15),
  );
  game = appendAction(game, [{ type: 'TravellerLeft', playerId: 'kai' }], at(45));
  game = appendAction(game, [{ type: 'PlayerDied', cause: 'left', playerId: 'ben' }], at(50));
  game = appendAction(game, [{ type: 'GameEnded', winner: 'evil', reason: 'Over' }], at(60));
  game = appendAction(game, [{ type: 'MvpSet', playerId: 'kai' }], at(150));
  expect(finishedGame(game)).toMatchObject({
    storyteller: { name: 'Sam' },
    duration: 60 * 60000,
    playerTime: (60 + 50 + 30) * 60000,
  });
});

it('keeps a permanent Storyteller through undo, without changing the date, duration or MVP', () => {
  const over = appendAction(
    newGame('past', 'trouble-brewing', T, [{ type: 'NightStarted', night: 1 }]),
    [{ type: 'GameEnded', winner: 'evil', reason: 'Two left' }],
    '2026-10-05T10:05:00.000Z',
  );
  const declined = appendAction(over, [{ type: 'MvpSet', playerId: null, declined: true }], T);
  const credit = {
    type: 'StorytellerSet',
    name: 'Lou',
    rosterId: 'lou',
    recordedLater: true,
  } as const;
  const saved = readSavedGame(appendAction(declined, [credit], '2026-11-01T10:00:00.000Z'));
  expect(lastPlayedAt(saved)).toBe(lastPlayedAt(over));
  expect(finishedGame(saved)).toMatchObject({ duration: 300000, storyteller: { name: 'Lou' } });
  const events = saved.events.map((e) => e.event);
  expect(replay(events).mvpId).toBeNull();
  expect(() => replay([...events, credit])).toThrow(/already/);
  const undone = undoLastAction(saved, T);
  expect(finishedGame(undone)?.storyteller?.name).toBe('Lou');
  const playing = undoLastAction(undone, T);
  expect(replay(playing.events.map((e) => e.event))).toMatchObject({
    result: null,
    storyteller: { name: 'Lou' },
  });
  expect(canUndo(playing)).toBe(false);
});

it('saves an MVP separately so undo keeps the end time and the game result', () => {
  let game = newGame('mvp', 'trouble-brewing', T, [
    { type: 'PlayerSeated', playerId: 'ben', seatIndex: 0, name: 'Ben' },
    { type: 'CharacterAssigned', playerId: 'ben', characterId: 'chef' },
    { type: 'NightStarted', night: 1 },
  ]);
  game = appendAction(
    game,
    [{ type: 'GameEnded', winner: 'evil', reason: 'Two left' }],
    '2026-10-05T10:05:00.000Z',
  );
  const awarded = readSavedGame(
    JSON.parse(
      JSON.stringify(
        appendAction(game, [{ type: 'MvpSet', playerId: 'ben' }], '2026-10-05T10:07:00.000Z'),
      ),
    ),
  );
  expect(lastPlayedAt(awarded)).toBe(Date.parse('2026-10-05T10:05:00.000Z'));
  expect(finishedGame(awarded)).toMatchObject({
    duration: 300000,
    players: [{ name: 'Ben', mvp: true }],
  });
  expect(finishedGame(undoLastAction(awarded, T))).toEqual(finishedGame(game));
});
