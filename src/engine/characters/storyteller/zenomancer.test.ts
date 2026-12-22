import { expect, it } from 'vitest';
import { TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING } from '../../../data/scripts';
import { gameEventSchema, type GameEvent } from '../../model/events';
import { buildNightPlan } from '../../night/plan';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { canHaveGoal, currentGoals, goalFor, goalMarker, zenomancerInPlay } from './zenomancer';

const seats: SeatSpec[] = [
  ['Josh', 'washerwoman'],
  ['Dom', 'poisoner'],
  ['Lenny', 'undertaker'],
  ['Eve', 'imp'],
  ['Ann', 'chef'],
  ['Flo', 'beggar', 'good'],
];
const zen: GameEvent = { type: 'StorytellerCharacterAdded', characterId: 'zenomancer' };
const first: GameEvent = { type: 'NightStarted', night: 1 };
const day = until({ kind: 'day', day: 1 });
const goal: GameEvent = {
  type: 'ZenomancerGoalSet',
  playerId: 'josh',
  given: true,
  goal: 'Start a round of applause.',
};
const achieved: GameEvent = { type: 'ZenomancerGoalAchieved', playerId: 'josh' };
const clue: GameEvent = { type: 'ZenomancerClueGiven', playerId: 'josh', clue: 'Dom began evil.' };

it.each([TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING])(
  'allows private goals at any time on $id without changing the turn or night order',
  (script) => {
    const base = buildGame(seats, [zen, first], script.id);
    const before = buildNightPlan(base, script, 1);
    const state = apply(base, { ...goal, given: false });
    expect(goalFor(state, 'josh')?.stage).toBe('draft');
    expect(goalMarker(state, 'josh')).toBeNull();
    expect(() => apply(state, achieved)).toThrow();
    const both = apply(state, goal, { ...goal, playerId: 'eve', goal: 'Stop the applause.' });
    expect(currentGoals(both)).toHaveLength(2);
    expect(goalMarker(both, 'josh')).toBe('Goal');
    expect(buildNightPlan(both, script, 1)).toEqual(before);
    expect(both.completedSteps).toEqual(base.completedSteps);
    const due = apply(
      both,
      { type: 'DawnReached', night: 1 },
      { type: 'NominationsOpened' },
      achieved,
      { type: 'ZenomancerCluePrepared', playerId: 'josh', clue: 'Dom began evil.' },
    );
    expect(goalMarker(due, 'josh')).toBe('True clue due');
    const next = apply(due, { type: 'NightStarted', night: 2 });
    expect(goalFor(next, 'josh')).toMatchObject({ stage: 'achieved', clue: 'Dom began evil.' });
    const told = apply(next, clue);
    expect(goalFor(told, 'josh')).toEqual({
      playerId: 'josh',
      goal: goal.goal,
      stage: 'rewarded',
      clue: clue.clue,
    });
    expect(goalMarker(told, 'josh')).toBeNull();
    expect(goalMarker(told, 'eve')).toBe('Goal');
    expect(() => apply(told, clue)).toThrow();
  },
);

it('keeps the goal on the person through a seat swap, a character change and a death', () => {
  const state = buildGame(seats, [
    zen,
    ...day,
    goal,
    { type: 'SeatsArranged', seats: ['dom', 'josh', 'lenny', 'eve', 'ann', 'flo'] },
    { type: 'CharacterChanged', playerId: 'josh', characterId: 'artist', cause: 'pithag' },
    { type: 'PlayerDied', playerId: 'josh', cause: 'other' },
    achieved,
    clue,
  ]);
  expect(goalFor(state, 'josh')?.stage).toBe('rewarded');
  expect(goalFor(state, 'dom')).toBeUndefined();
});

it('includes dead Travellers but stops offering goals for people who left', () => {
  const dead = buildGame(seats, [zen, ...day, { type: 'Exiled', playerId: 'flo' }]);
  expect(canHaveGoal(dead, 'flo')).toBe(true);
  const active = apply(dead, { ...goal, playerId: 'flo' });
  expect(goalMarker(active, 'flo')).toBe('Goal');
  const gone = buildGame(seats, [
    zen,
    ...day,
    goal,
    { type: 'PlayerDied', playerId: 'josh', cause: 'left' },
  ]);
  expect(canHaveGoal(gone, 'josh')).toBe(false);
  expect(currentGoals(gone)).toEqual([]);
  expect(() => apply(gone, achieved)).toThrow();
});

it('keeps a spoken reward separate from poison, Fibbin and character information', () => {
  const game = buildGame(seats, [
    zen,
    { ...zen, characterId: 'fibbin' },
    ...day,
    {
      type: 'ReminderAdded',
      playerId: 'josh',
      reminderId: 'poison',
      sourceCharacterId: 'poisoner',
      sourcePlayerId: 'dom',
      label: 'Poisoned',
      expires: 'dusk',
    },
  ]);
  const done = apply(game, goal, achieved, { ...clue, clue: null });
  expect(goalFor(done, 'josh')).toMatchObject({ stage: 'rewarded', clue: null });
  expect(done.reminders).toEqual(game.reminders);
  expect(done.completedSteps).toEqual(game.completedSteps);
});

it('requires the Loric and a real player, and never rewards an unfinished or retired goal', () => {
  const normal = buildGame(seats, day);
  const setup = buildGame(seats, [zen]);
  for (const state of [normal, setup]) {
    expect(zenomancerInPlay(state)).toBe(false);
    expect(() => apply(state, goal)).toThrow();
  }
  const active = apply(setup, first, goal);
  expect(() => apply(active, { ...goal, playerId: 'unknown' })).toThrow();
  expect(() => apply(active, clue)).toThrow();
  const updated = apply(active, { ...goal, goal: 'Edited' });
  expect(goalFor(updated, 'josh')?.goal).toBe('Edited');
  const retired = apply(updated, { type: 'ZenomancerGoalRemoved', playerId: 'josh' });
  expect(() => apply(retired, achieved)).toThrow();
  expect(currentGoals(retired)).toHaveLength(0);
  expect(
    currentGoals(apply(active, { type: 'GameEnded', winner: 'good', reason: 'Game over' })),
  ).toHaveLength(0);
});

it('validates private note text when loading a saved game', () => {
  expect(gameEventSchema.parse({ ...goal, goal: '  ok  ' })).toEqual({ ...goal, goal: 'ok' });
  for (const value of ['   ', 'x'.repeat(601), 1]) {
    expect(gameEventSchema.safeParse({ ...goal, goal: value }).success).toBe(false);
    expect(gameEventSchema.safeParse({ ...clue, clue: value }).success).toBe(false);
  }
});
