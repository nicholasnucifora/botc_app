import { expect, it } from 'vitest';
import { getScript } from '../../../data/scripts';
import { gameEventSchema, type GameEvent } from '../../model/events';
import { noteText } from '../../day/note';
import {
  fiddlerDemons,
  fiddlerPlayers,
  canCallFiddler,
  canPickFiddler,
  fiddlerPair,
  fiddlerResult,
} from './fiddler';
import { playedGame } from '../../history/stats';
import { gameRecap } from '../../history/recap';
import { replay } from '../../reducer';
import { apply, buildGame, seatEvents, until, type SeatSpec } from '../../testing/builders';
import { openingAnnouncements } from '../../setup/announcements';

const table: SeatSpec[] = [
  ['Anna', 'empath'],
  ['Ben', 'soldier'],
  ['Cara', 'monk'],
  ['Dan', 'spy'],
  ['Eve', 'imp'],
  ['Fred', 'voudon', 'evil'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'fiddler' } as const;
const start = { type: 'FiddlerStarted', demonId: 'eve' } as const;
const night = { type: 'NightStarted', night: 1 } as const;
const day = until({ kind: 'day', day: 1 });
const challenge = (playerId: string) => ({ type: 'FiddlerPicked', playerId }) as const;
const vote = { type: 'FiddlerRevealed' } as const;
const count = (index: 0 | 1, hands: number) => ({ type: 'FiddlerCounted', index, hands }) as const;

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'explains the final vote on %s and lets the Storyteller activate it during any live phase',
  (scriptId) => {
    const setup = buildGame(table, [add], scriptId);
    const words = openingAnnouncements(setup, getScript(scriptId)).find(
      (a) => a.character.id === 'fiddler',
    )!.words;
    expect(noteText(words, setup)).toMatch(/tie/i);
    expect(gameEventSchema.safeParse(start).success).toBe(true);
    const phases: GameEvent[][] = [
      [night],
      day,
      [...day, { type: 'NominationsOpened' }],
      [...day, { type: 'NightStarted', night: 2 }],
    ];
    for (const phase of phases) {
      const state = apply(setup, ...phase, start);
      expect(state.fiddler?.demonId).toBe('eve');
      expect(() => apply(state, start)).toThrow();
      expect(() =>
        apply(state, { type: 'PlayerDied', playerId: 'anna', cause: 'demon' }),
      ).toThrow();
      expect(() => apply(state, { type: 'Executed', playerId: 'anna' })).toThrow();
      expect(() =>
        apply(state, { type: 'StorytellerCharacterRemoved', characterId: 'fiddler' }),
      ).toThrow();
    }
  },
);

it('can be announced late, removed before use and never called in setup, by a Spy, or after the game', () => {
  const playing = buildGame(table, day);
  expect(() => apply(playing, start)).toThrow();
  expect(() => buildGame(table, [add, start])).toThrow();
  const ready = apply(playing, add);
  expect(canCallFiddler(ready, 'dan')).toBe(false);
  expect(() => apply(ready, { ...start, demonId: 'dan' })).toThrow();
  expect(() =>
    apply(ready, { type: 'StorytellerCharacterRemoved', characterId: 'fiddler' }, start),
  ).toThrow();
  expect(() =>
    apply(ready, { type: 'GameEnded', winner: 'good', reason: 'Test' }, start),
  ).toThrow();
  expect(
    canCallFiddler(
      buildGame(
        [
          ['Eve', 'imp'],
          ['Dan', 'spy'],
        ],
        [add, night],
      ),
      'eve',
    ),
  ).toBe(false);
});

it('keeps teams hidden until handback, then checks actual teams and excludes people who left', () => {
  const picking = buildGame(
    [...table, ['Grace', 'recluse']],
    [add, night, { type: 'PlayerDied', playerId: 'anna', cause: 'left' }, start],
  );
  for (const id of ['eve', 'anna', 'missing']) {
    expect(canPickFiddler(picking, id)).toBe(false);
    expect(() => apply(picking, challenge(id))).toThrow();
  }
  for (const id of ['dan', 'fred', 'grace', 'ben']) {
    expect(canPickFiddler(picking, id)).toBe(true);
    const locked = apply(picking, challenge(id));
    expect(() => apply(locked, challenge('cara'))).toThrow();
    expect(() => apply(locked, count(0, 1))).toThrow();
    if (id === 'dan' || id === 'fred') {
      expect(fiddlerPair(locked)).toBeNull();
      expect(() => apply(locked, vote)).toThrow();
    } else {
      expect(apply(locked, vote).fiddler?.hands).toEqual([null, null]);
    }
  }
  expect(fiddlerPlayers(picking)).toHaveLength(6);
});

it('includes dead opponents and spent tokens without consuming or returning a vote', () => {
  const opened = buildGame(
    [...table.slice(0, 5), ['Grace', 'thief', 'good']],
    [
      add,
      ...day,
      { type: 'PlayerDied', playerId: 'anna', cause: 'demon' },
      { type: 'NominationsOpened' },
      { type: 'DeadVoteSet', playerId: 'anna', spent: true },
      start,
      challenge('anna'),
      vote,
    ],
  );
  const counted = apply(opened, count(0, 6), count(1, 1));
  expect(fiddlerResult(counted)).toEqual({ winner: 'good', reason: 'Fiddler · Anna 6 · Eve 1.' });
  expect(counted.manualDeadVotes).toEqual([{ playerId: 'anna', day: 1 }]);
  expect(counted.nominations).toHaveLength(0);
});

it('ignores the Voudon, allows a Traveller challenge, and enforces counts and the winner', () => {
  const opened = buildGame(
    [...table, ['Grace', 'thief', 'good']],
    [add, ...day, start, challenge('grace'), vote],
  );
  expect(fiddlerPair(opened)?.map((p) => p.id)).toEqual(['eve', 'grace']);
  for (const n of [-1, 0.5, 8]) expect(() => apply(opened, count(0, n))).toThrow();
  const one = apply(opened, count(1, 7));
  expect(fiddlerResult(one)).toBeNull();
  expect(() => apply(one, { type: 'GameEnded', winner: 'good', reason: 'Early' })).toThrow();
  const both = apply(one, count(0, 7));
  expect(fiddlerResult(both)?.winner).toBe('evil');
  const corrected = apply(both, count(0, 5));
  expect(fiddlerResult(corrected)?.winner).toBe('good');
  expect(() => apply(corrected, { type: 'GameEnded', winner: 'evil', reason: 'Wrong' })).toThrow();
  const ended = apply(corrected, { type: 'GameEnded', ...fiddlerResult(corrected)! });
  expect(() => apply(ended, count(0, 7))).toThrow();
  expect(apply(ended, { type: 'MvpSet', playerId: 'eve' }).mvpId).toBe('eve');
});

it('a good Demon must face evil and loses even a 0–0 tie', () => {
  const picking = buildGame(table, [
    add,
    night,
    { type: 'AlignmentChanged', playerId: 'eve', alignment: 'good', cause: 'test' },
    start,
  ]);
  expect(() => apply(picking, challenge('anna'), vote)).toThrow();
  const tied = apply(picking, challenge('dan'), vote, count(0, 0), count(1, 0));
  expect(fiddlerResult(tied)).toEqual({
    winner: 'evil',
    reason: 'Fiddler · Dan 0 · Eve 0. Evil wins the tie.',
  });
  expect(fiddlerResult(apply(tied, count(1, 1)))?.winner).toBe('good');
});

it('follows Demon succession, leaving several Demons to the Storyteller', () => {
  const initial = buildGame(table, [add, night]);
  const died = { type: 'PlayerDied', playerId: 'eve', cause: 'demon' } as const;
  expect(canCallFiddler(apply(initial, died), 'eve')).toBe(true);
  const two = apply(initial, {
    type: 'CharacterChanged',
    playerId: 'dan',
    characterId: 'imp',
    cause: 'imp',
  });
  expect(fiddlerDemons(two).map((p) => p.id)).toEqual(['dan', 'eve']);
  const passed = apply(two, died);
  expect(canCallFiddler(passed, 'eve')).toBe(false);
  expect(canCallFiddler(passed, 'dan')).toBe(true);
});

it('replays the choice, final tally and ending in review and stats', () => {
  const events: GameEvent[] = [
    ...seatEvents(table),
    night,
    add,
    start,
    challenge('ben'),
    vote,
    count(0, 1),
    count(1, 3),
  ];
  const result = fiddlerResult(replay(events))!;
  events.push({ type: 'GameEnded', ...result });
  const restored = events.map((e) => gameEventSchema.parse(e));
  expect(replay(restored).result).toEqual({ winner: 'evil', reason: 'Fiddler · Ben 1 · Eve 3.' });
  expect(playedGame({ id: 'test', events: restored, endedAt: 123, duration: 1 })?.ending).toBe(
    'fiddler',
  );
  const recap = gameRecap(
    restored.map((event, i) => ({ event, action: i + 1, seq: i + 1, at: '2026-12-16T12:00:00Z' })),
    getScript('trouble-brewing'),
  );
  expect(recap.slice(-2).map((e) => e.title)).toEqual(['Fiddler', 'Game over']);
});

it('takes 6 and 7 hands from ten people and lets the contestants vote too', () => {
  const ten: SeatSpec[] = [
    ...table,
    ['George', 'slayer'],
    ['Helen', 'chef'],
    ['Isa', 'butler'],
    ['Jim', 'mayor'],
  ];
  const voting = buildGame(ten, [add, ...day, start, challenge('anna'), vote]);
  expect(fiddlerPlayers(voting).map((p) => p.id)).toEqual(expect.arrayContaining(['anna', 'eve']));
  expect(fiddlerResult(apply(voting, count(0, 6), count(1, 7)))).toEqual({
    winner: 'evil',
    reason: 'Fiddler · Anna 6 · Eve 7.',
  });
  expect(fiddlerResult(apply(voting, count(0, 10), count(1, 10)))?.winner).toBe('evil');
  expect(() => apply(voting, count(0, 11))).toThrow();
});
