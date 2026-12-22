import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../model/events';
import type { GameResult, GameState } from '../model/state';
import { replay } from '../reducer';
import { detectWin, duskWin, executionWin, klutzResult, saintLoss } from '../resolution/wins';
import { seatEvents, until, type SeatSpec } from '../testing/builders';
import {
  gameNights,
  gameStats,
  storytellerStats,
  winRateHistory,
  playedGame,
  type Ending,
  type PlayedGame,
} from './stats';

const night = (n: number): GameEvent => ({ type: 'NightStarted', night: n });
const dawn = (n: number): GameEvent => ({ type: 'DawnReached', night: n });
const executed = (playerId: string): GameEvent => ({ type: 'Executed', playerId });
const killed = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'demon' });

/**
 * Ends the game the way the app does, with the win it finds. `win` sees the game so far; `then`
 * happens before the game ends (e.g. the execution a Saint's loss is worked out for).
 */
function endWith(
  events: GameEvent[],
  win: (state: GameState) => GameResult | null,
  then: GameEvent[] = [],
): GameEvent[] {
  const result = win(replay(events));
  if (!result) throw new Error('nobody won');
  return [...events, ...then, { type: 'GameEnded', winner: result.winner, reason: result.reason }];
}

const play = (events: GameEvent[], id = 'g1', endedAt = 0, duration: number | null = null) =>
  playedGame({ id, events, endedAt, duration });

const SEVEN: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Em', 'empath'],
  ['Sam', 'monk'],
  ['Ali', 'slayer'],
  ['Bo', 'virgin'],
];

/** Mia executed, Em killed, Pat executed, Sam killed (3 left), then the Imp executed. */
const SEVEN_PLAYED: GameEvent[] = [
  ...seatEvents(SEVEN),
  ...until({ kind: 'day', day: 1 }),
  executed('mia'),
  night(2),
  killed('em'),
  dawn(2),
  executed('pat'),
  night(3),
  killed('sam'),
  dawn(3),
  executed('zoe'),
];

const FIVE: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Pat', 'poisoner'],
  ['Mia', 'chef'],
  ['Em', 'empath'],
  ['Sam', 'monk'],
];
const with5 = (seat: string, characterId: string): SeatSpec[] =>
  FIVE.map((s) => (s[0] === seat ? [seat, characterId] : s));

describe('a finished game', () => {
  it('records who died first, who was executed first and who made the final three', () => {
    const game = play(endWith(SEVEN_PLAYED, detectWin))!;
    expect(game).toMatchObject({
      winner: 'good',
      ending: 'demon-executed',
      days: 3,
      playerCount: 7,
      demons: ['imp'],
    });
    const names = (pick: (p: PlayedGame['players'][number]) => boolean) =>
      game.players.filter(pick).map((p) => p.name);
    expect(names((p) => p.executedFirst)).toEqual(['Mia']);
    expect(names((p) => p.killedFirst)).toEqual(['Em']);
    expect(names((p) => p.finalThree)).toEqual(['Zoe', 'Ali', 'Bo']);
    expect(names((p) => p.aliveAtEnd)).toEqual(['Ali', 'Bo']);
    expect(names((p) => p.won)).toEqual(['Mia', 'Em', 'Sam', 'Ali', 'Bo']);
    expect(names((p) => p.demon)).toEqual(['Zoe']);
    expect(game.players.find((p) => p.name === 'Sam')).toMatchObject({
      characterId: 'monk',
      alignment: 'good',
      killedByDemon: 1,
      executed: 0,
    });
  });

  it("isn't counted until it's over", () => {
    expect(play(SEVEN_PLAYED)).toBeNull();
  });

  it('counts a Minion who became the Demon, and the character they were dealt', () => {
    const seats = with5('Pat', 'scarletwoman');
    const events = [
      ...seatEvents(seats),
      ...until({ kind: 'day', day: 1 }),
      night(2),
      // The Imp kills themself and the Scarlet Woman takes over.
      { type: 'PlayerDied', playerId: 'zoe', cause: 'demon' },
      {
        type: 'CharacterChanged',
        playerId: 'pat',
        characterId: 'imp',
        cause: 'imp',
      },
      dawn(2),
      executed('pat'),
    ] satisfies GameEvent[];
    const game = play(endWith(events, detectWin))!;
    const pat = game.players.find((p) => p.name === 'Pat')!;
    expect(pat).toMatchObject({ characterId: 'scarletwoman', demon: true });
    // The Imp killing themself still counts: the Demon killed them.
    expect(game.players.find((p) => p.name === 'Zoe')?.killedFirst).toBe(true);
    expect(game).toMatchObject({ ending: 'demon-executed', demons: ['imp'] });
  });

  it("doesn't count someone leaving as being killed", () => {
    const events = [
      ...seatEvents(SEVEN),
      ...until({ kind: 'night', night: 2 }),
      { type: 'PlayerDied', playerId: 'bo', cause: 'left' },
      killed('em'),
      dawn(2),
      executed('zoe'),
    ] satisfies GameEvent[];
    const game = play(endWith(events, detectWin))!;
    expect(game.players.filter((p) => p.killedFirst).map((p) => p.name)).toEqual(['Em']);
  });
});

describe('how games were won', () => {
  const cases: Array<[Ending, GameEvent[]]> = [
    [
      'demon-shot',
      endWith(
        [
          ...seatEvents(with5('Sam', 'slayer')),
          ...until({ kind: 'day', day: 1 }),
          { type: 'SlayerShot', slayerId: 'sam', targetId: 'zoe' },
          { type: 'PlayerDied', playerId: 'zoe', cause: 'slayer' },
        ],
        detectWin,
      ),
    ],
    [
      'demon-left',
      endWith(
        [
          ...seatEvents(FIVE),
          ...until({ kind: 'day', day: 1 }),
          { type: 'PlayerDied', playerId: 'zoe', cause: 'left' },
        ],
        detectWin,
      ),
    ],
    [
      'two-left',
      endWith(
        [
          ...seatEvents(FIVE),
          ...until({ kind: 'day', day: 1 }),
          executed('mia'),
          night(2),
          killed('em'),
          dawn(2),
          executed('sam'),
        ],
        detectWin,
      ),
    ],
    [
      'saint',
      endWith(
        [...seatEvents(with5('Sam', 'saint')), ...until({ kind: 'day', day: 1 })],
        (state) => saintLoss(state, 'sam'),
        [executed('sam')],
      ),
    ],
    [
      'mayor',
      endWith(
        [
          ...seatEvents(with5('Mia', 'mayor')),
          ...until({ kind: 'day', day: 1 }),
          executed('pat'),
          night(2),
          killed('em'),
          dawn(2),
        ],
        (state) => duskWin(state, 2),
      ),
    ],
    [
      'vortox',
      endWith(
        [
          ...seatEvents(
            [
              ['Zoe', 'vortox'],
              ['Pat', 'witch'],
              ['Mia', 'clockmaker'],
              ['Em', 'dreamer'],
              ['Sam', 'flowergirl'],
            ],
            'sects-and-violets',
          ),
          ...until({ kind: 'day', day: 1 }),
        ],
        (state) => duskWin(state, 1),
      ),
    ],
    [
      'klutz',
      endWith(
        [
          ...seatEvents(
            [
              ['Zoe', 'fanggu'],
              ['Pat', 'witch'],
              ['Mia', 'klutz'],
              ['Em', 'dreamer'],
              ['Sam', 'clockmaker'],
            ],
            'sects-and-violets',
          ),
          ...until({ kind: 'day', day: 1 }),
          executed('mia'),
        ],
        (state) => klutzResult(state, 'mia', 'pat'),
      ),
    ],
    [
      'twin',
      endWith(
        [
          ...seatEvents(
            [
              ['Zoe', 'fanggu'],
              ['Pat', 'eviltwin'],
              ['Mia', 'clockmaker'],
              ['Em', 'dreamer'],
              ['Sam', 'flowergirl'],
            ],
            'sects-and-violets',
          ),
          { type: 'TwinChosen', playerId: 'mia' },
          ...until({ kind: 'day', day: 1 }),
        ],
        (state) => executionWin(state, 'mia'),
        [executed('mia')],
      ),
    ],
    [
      'mastermind',
      endWith(
        [
          ...seatEvents(
            [
              ['Zoe', 'po'],
              ['Pat', 'mastermind'],
              ['Mia', 'chambermaid'],
              ['Em', 'grandmother'],
              ['Sam', 'innkeeper'],
            ],
            'bad-moon-rising',
          ),
          ...until({ kind: 'day', day: 1 }),
          executed('zoe'),
          { type: 'MastermindTriggered' },
          night(2),
          dawn(2),
        ],
        (state) => executionWin(state, 'mia'),
        [executed('mia')],
      ),
    ],
  ];

  it('groups earlier wins and wins with living Travellers under the same two-player ending', () => {
    const events = [
      ...seatEvents([...FIVE, ['Tom', 'thief', 'good'], ['Tim', 'judge', 'evil']]),
      ...until({ kind: 'day', day: 1 }),
      executed('mia'),
      night(2),
      killed('em'),
      dawn(2),
      executed('sam'),
    ];
    expect(play(endWith(events, detectWin))?.ending).toBe('two-left');
    expect(
      play([
        ...events,
        {
          type: 'GameEnded',
          winner: 'evil',
          reason: "Only 2 players are alive (Travellers don't count).",
        },
      ])?.ending,
    ).toBe('two-left');
  });

  it.each(cases)('%s', (ending, events) => {
    expect(play(events)?.ending).toBe(ending);
  });
});

describe('stats across games', () => {
  const HOUR = 60 * 60 * 1000;
  const won = play(endWith(SEVEN_PLAYED, detectWin), 'won', 10 * HOUR, HOUR)!;
  const lost = play(
    endWith(
      [
        ...seatEvents(SEVEN),
        ...until({ kind: 'day', day: 1 }),
        executed('ali'),
        night(2),
        killed('bo'),
        dawn(2),
        executed('mia'),
        night(3),
        killed('sam'),
        dawn(3),
        executed('em'),
      ],
      detectWin,
    ),
    'lost',
    11 * HOUR,
    30 * 60 * 1000,
  )!;

  it('gives both Knaves the full hour and result without duplicating the group game', () => {
    const game = play(
      endWith(
        [
          ...seatEvents(SEVEN),
          { type: 'StorytellerSet', rosterId: 'steve', name: 'Steve' },
          { type: 'StorytellerCharacterAdded', characterId: 'knaves' },
          { type: 'KnavesSet', rosterId: 'alex', name: 'Alex', liar: 'second' },
          ...SEVEN_PLAYED.slice(seatEvents(SEVEN).length),
        ],
        detectWin,
      ),
      'both',
      20 * HOUR,
      HOUR,
    )!;
    const report = storytellerStats([game]);
    expect(report).toMatchObject({ known: 1, timed: 1, hosting: HOUR, playerTime: 7 * HOUR });
    expect(report.rows.map((r) => r.name)).toEqual(['Steve', 'Alex']);
    for (const row of report.rows)
      expect(row).toMatchObject({
        games: 1,
        hosting: HOUR,
        good: 1,
        finalThree: 1,
        playerTime: 7 * HOUR,
      });
  });

  it('credits the recorded Storyteller and counts games reaching three once per game', () => {
    const run = play(
      endWith(
        [
          ...seatEvents(SEVEN),
          { type: 'StorytellerSet', rosterId: 'x', name: 'Setup' },
          { type: 'StorytellerSet', rosterId: 'jo', name: 'Jo' },
          ...SEVEN_PLAYED.slice(seatEvents(SEVEN).length),
        ],
        detectWin,
      ),
      'run',
      20 * HOUR,
      2 * HOUR,
    )!;
    const early = play(
      [
        ...seatEvents(FIVE),
        { type: 'StorytellerSet', rosterId: 'jo', name: 'Joseph' },
        night(1),
        dawn(1),
        executed('zoe'),
        { type: 'GameEnded', winner: 'good', reason: 'The Demon is dead.' },
      ],
      'early',
      25 * HOUR,
      null,
    )!;
    const evil = { ...lost, storyteller: { rosterId: null, name: ' jo ' } };
    const report = storytellerStats([early, won, run, evil]);
    expect(report).toMatchObject({
      known: 3,
      unknown: 1,
      timed: 2,
      hosting: 2.5 * HOUR,
      playerTime: 17.5 * HOUR,
    });
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0]).toMatchObject({
      rosterId: 'jo',
      name: 'Joseph',
      games: 3,
      timed: 2,
      good: 2,
      evil: 1,
      finalThree: 2,
      goodFromThree: 1,
      scripts: [{ id: 'trouble-brewing', count: 3 }],
      hosting: 2.5 * HOUR,
      averageDuration: 1.25 * HOUR,
      playerTime: 17.5 * HOUR,
      largest: 7,
      averageSize: 19 / 3,
    });
    expect(storytellerStats([won])).toMatchObject({ rows: [], unknown: 1 });
    const filtered = storytellerStats([early], [run, early, evil]);
    expect(filtered.rows[0]).toMatchObject({
      games: 1,
      averageDuration: null,
      hosting: null,
      playerTime: null,
      finalThree: 0,
    });
  });

  it('keeps same-name Storytellers separate even when filtering out the other one', () => {
    const stories = ['a', 'b', null].map((rosterId, i) => ({
      ...won,
      id: String(i),
      storyteller: { rosterId, name: 'Jess' },
    }));
    expect(storytellerStats(stories).rows).toHaveLength(3);
    expect(storytellerStats(stories)).toMatchObject({
      known: 3,
      timed: 3,
      playerTime: 21 * HOUR,
      hosting: 3 * HOUR,
    });
    expect(storytellerStats(stories.slice(1), stories).rows).toHaveLength(2);
  });

  it('only shows qualifying players on the filtered group timeline', () => {
    const absent = {
      ...won,
      id: 'absent',
      endedAt: won.endedAt + 1,
      players: won.players.filter((p) => p.name !== 'Mia'),
    };
    expect(winRateHistory(gameStats([won, lost]), 'rolling')).toEqual([]);
    const third = gameStats([lost, absent, won]);
    expect(winRateHistory(third, 'rolling').some((s) => s.player.name === 'Mia')).toBe(false);
    expect(winRateHistory(third, 'rolling').find((s) => s.player.name === 'Pat')?.points).toEqual([
      0,
      0,
      1 / 3,
    ]);
    const stats = gameStats([lost, absent, won, { ...won, id: 'end', endedAt: 12 * HOUR }]);
    expect(winRateHistory(stats, 'rolling').find((s) => s.player.name === 'Mia')?.points).toEqual([
      1,
      1,
      1 / 2,
      2 / 3,
    ]);
    const scattered = gameStats([
      won,
      { ...won, id: 'x', players: lost.players },
      { ...won, id: 'y', players: [] },
    ]);
    expect(winRateHistory(scattered, 'rolling')).toEqual([]);
  });

  it('starts at group game three, carries over game six and extends to the last game', () => {
    const games = [null, null, won, lost, won, null, lost, null].map((game, i) => ({
      ...(game ?? won),
      players: game?.players ?? won.players.filter((p) => p.name !== 'Mia'),
      id: String(i + 1),
      endedAt: i,
    }));
    const stats = gameStats(games.toReversed());
    for (const mode of ['rolling', 'overall'] as const) {
      const mia = winRateHistory(stats, mode).find((s) => s.player.name === 'Mia')!;
      expect(mia.player.games).toBe(4);
      expect(mia.missed.has(5)).toBe(true);
      expect(mia.missed.has(6)).toBe(false);
      expect(mia.points).toEqual([null, null, 1, 1 / 2, 2 / 3, 2 / 3, 1 / 2, 1 / 2]);
      const filtered = gameStats(games.slice(3));
      expect(winRateHistory(filtered, mode).find((s) => s.player.name === 'Mia')!.points).toEqual([
        0,
        1 / 2,
        1 / 2,
        1 / 3,
        1 / 3,
      ]);
    }
  });

  it('drops the oldest personal result on game eleven only for the rolling rate', () => {
    const games = Array.from({ length: 11 }, (_, i) => ({
      ...(i === 0 ? won : lost),
      id: String(i),
      endedAt: i,
    }));
    const stats = gameStats(games);
    const mia = (mode: 'rolling' | 'overall') =>
      winRateHistory(stats, mode).find((s) => s.player.name === 'Mia')!.points;
    expect(mia('rolling').slice(-2)).toEqual([1 / 10, 0]);
    expect(mia('overall').slice(-2)).toEqual([1 / 10, 1 / 11]);
    const skipped = Array.from({ length: 12 }, (_, i) => ({
      ...lost,
      players: [],
      id: 'skip' + i,
      endedAt: 9.5,
    }));
    const withBreak = winRateHistory(gameStats([...games, ...skipped]), 'rolling').find(
      (s) => s.player.name === 'Mia',
    )!;
    expect(withBreak.points.slice(9, 22)).toEqual(Array(13).fill(1 / 10));
    expect(withBreak.points[22]).toBe(0);
  });

  it('counts only the final MVP per game, including on the losing team', () => {
    const end = endWith(SEVEN_PLAYED, detectWin);
    const awarded = play(
      [...end, { type: 'MvpSet', playerId: 'mia' }, { type: 'MvpSet', playerId: 'zoe' }],
      'award',
    )!;
    const stats = gameStats([won, awarded]);
    expect(stats.players.filter((p) => p.mvps)).toMatchObject([{ name: 'Zoe', mvps: 1 }]);
    expect(() => replay([...SEVEN_PLAYED, { type: 'MvpSet', playerId: 'mia' }])).toThrow();
    expect(() => replay([...end, { type: 'MvpSet', playerId: 'absent' }])).toThrow();
  });

  it('adds up wins, first deaths and the final three, with how many games each played', () => {
    const stats = gameStats([lost, won]);
    expect(stats.games.map((g) => g.id)).toEqual(['won', 'lost']);
    expect(stats).toMatchObject({
      goodWins: 1,
      evilWins: 1,
      timePlayed: 1.5 * HOUR,
      averageDuration: 0.75 * HOUR,
      endings: [
        { ending: 'demon-executed', winner: 'good', count: 1 },
        { ending: 'two-left', winner: 'evil', count: 1 },
      ],
      demons: [{ characterId: 'imp', games: 2, evilWins: 1 }],
    });
    expect(stats.longest?.id).toBe('won');
    expect(stats.shortest?.id).toBe('lost');

    const mia = stats.players.find((p) => p.name === 'Mia')!;
    expect(mia).toMatchObject({
      games: 2,
      wins: 1,
      good: { games: 2, wins: 1 },
      evil: { games: 0, wins: 0 },
      executedFirst: 1,
      executed: 2,
      bestStreak: 1,
      streak: { won: false, length: 1 },
      characters: [{ characterId: 'chef', count: 2 }],
    });
    const zoe = stats.players.find((p) => p.name === 'Zoe')!;
    expect(zoe).toMatchObject({ wins: 1, demon: 2, finalThree: 2, streak: { won: true } });
    expect(stats.players.find((p) => p.name === 'Bo')).toMatchObject({ killedFirst: 1 });
  });

  it('counts a friend typed in by name as the same person', () => {
    const asFriend = {
      ...won,
      players: won.players.map((p) => (p.name === 'Mia' ? { ...p, rosterId: 'f-mia' } : p)),
    };
    const typedIn = { ...lost, players: lost.players.map((p) => ({ ...p, rosterId: null })) };
    const mia = gameStats([asFriend, typedIn]).players.filter((p) => p.name === 'Mia');
    expect(mia).toEqual([expect.objectContaining({ key: 'f-mia', rosterId: 'f-mia', games: 2 })]);
  });

  it('groups games into game nights', () => {
    const at = (id: string, hours: number) => ({ ...won, id, endedAt: hours * HOUR });
    const nights = gameNights([at('c', 26), at('a', 20), at('b', 22), at('d', 50)]);
    expect(nights.map((n) => n.map((g) => g.id))).toEqual([['a', 'b', 'c'], ['d']]);
  });
});
