import { expect, it } from 'vitest';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../../data/scripts';
import { dayNotices } from '../../day/notices';
import type { GameState } from '../../model/state';
import { buildNightPlan, currentStep } from '../../night/plan';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { wokeTonight } from '../bmr/woke';
import { changeVolunteers, duchessChoices, duchessGroup } from './duchess';

const seats: SeatSpec[] = [
  ['Ann', 'chef'],
  ['Ben', 'empath'],
  ['Eve', 'imp'],
  ['Dan', 'poisoner'],
  ['Cal', 'soldier'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'duchess' } as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'duchess' } as const;
const day = [add, ...until({ kind: 'day', day: 1 })];
const night = { type: 'NightStarted', night: 2 } as const;
const trio = ['ann', 'ben', 'eve'];
const visits = (visitorIds: string[], falseInfoId: string | null = null) =>
  ({ type: 'DuchessVisitorsSet', visitorIds, falseInfoId }) as const;
const done = (stepId: string) =>
  ({ type: 'NightStepCompleted', night: 2, stepId, result: { kind: 'done' } }) as const;
const impair = (playerId: string, label: 'Poisoned' | 'Drunk') =>
  ({
    type: 'ReminderAdded',
    reminderId: playerId,
    playerId,
    label,
    sourcePlayerId: null,
    sourceCharacterId: label === 'Poisoned' ? 'poisoner' : 'sailor',
    expires: 'never',
  }) as const;
const plan = (state: GameState) => buildNightPlan(state, TROUBLE_BREWING, 2);
const note = (state: GameState) => dayNotices(state).find((n) => n.characterId === 'duchess');

it.each([TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING])(
  'only schedules a Duchess visit for exactly three volunteers on $id',
  (script) => {
    const base = buildGame(seats, [add], script.id);
    expect(buildNightPlan(base, script, 1).some((s) => s.characterId === 'duchess')).toBe(false);
    const state = apply(base, ...until({ kind: 'day', day: 1 }));
    expect(note(state)?.act?.kind).toBe('duchess');
    const four = [...trio, 'cal'];
    for (const ids of [[], ['ann'], ['ann', 'ben'], four]) {
      const tooFewOrMany = apply(state, visits(ids), night);
      expect(duchessChoices(tooFewOrMany, 2)).toBeNull();
      expect(buildNightPlan(tooFewOrMany, script, 2).some((s) => s.characterId === 'duchess')).toBe(
        false,
      );
    }
    const nominations = apply(state, visits(trio, 'ben'), { type: 'NominationsOpened' });
    const extra = apply(nominations, changeVolunteers(nominations, 'cal'));
    expect(note(extra)?.act?.label).toBe('Review visitors (4)');
    expect(duchessGroup(extra, 1)).toMatchObject({ ready: false, falseInfoId: null });
    const agreed = apply(extra, changeVolunteers(extra, 'ann'));
    expect(agreed.dayFlags[1]).toBeUndefined();
    expect(duchessGroup(agreed, 1)).toMatchObject({
      ready: true,
      visitorIds: ['ben', 'eve', 'cal'],
      falseInfoId: null,
    });
    const second = apply(agreed, night);
    expect(
      buildNightPlan(second, script, 2)
        .slice(0, 2)
        .map((s) => s.id),
    ).toEqual(['dusk', 'duchess']);
    const nextDay = apply(second, { type: 'DawnReached', night: 2 });
    expect(duchessGroup(nextDay, 2).visitorIds).toEqual([]);
    expect(duchessChoices(nextDay, 3)).toBeNull();
  },
);

it('keeps dead volunteers, including an executed visitor, even with poison, drunkenness and a Vortox', () => {
  const state = buildGame(
    [['Ann', 'chef'], ['Ben', 'empath'], ['Eve', 'vortox'], ...seats.slice(3)],
    [
      ...day,
      { type: 'PlayerDied', playerId: 'ann', cause: 'other' },
      visits(trio, 'ann'),
      { type: 'Executed', playerId: 'eve' },
      impair('ben', 'Poisoned'),
      impair('ann', 'Drunk'),
      night,
    ],
  );
  const result = duchessChoices(state, 2, { wrong: '2' })!.result!;
  expect(result).toMatchObject({ visitorIds: trio, evil: 1, wrong: 2, falseInfoId: 'ann' });
  const prepared = apply(state, { ...done('duchess'), result });
  expect(
    plan(prepared)
      .filter((s) => s.duchess)
      .map((s) => [s.actorIds, s.duchess?.number]),
  ).toEqual([
    [['ann'], 2],
    [['ben'], 1],
    [['eve'], 1],
  ]);
});

it.each([
  { ids: ['ann', 'ben', 'cal'], count: 0 },
  { ids: trio, count: 1 },
  { ids: ['ann', 'dan', 'eve'], count: 2 },
  { ids: ['eve', 'dan', 'kim'], count: 3 },
])('counts all three, including the listener, when $count are evil', ({ ids, count }) => {
  const state = buildGame([...seats, ['Kim', 'butcher', 'evil']], [...day, visits(ids), night]);
  const falseInfoId = ids[0]!;
  expect(duchessChoices(state, 2, { falseInfoId })?.result).toBeNull();
  expect(duchessChoices(state, 2, { wrong: String((count + 1) % 4) })?.result).toBeNull();
  for (const n of [0, 1, 2, 3]) {
    const choice = duchessChoices(state, 2, { falseInfoId, wrong: String(n) })!;
    expect(choice.evil).toBe(count);
    if (n === count) expect(choice.result).toBeNull();
    else expect(choice.result).toMatchObject({ evil: count, wrong: n, falseInfoId });
  }
});

it('asks for a registration when a dead Spy or Recluse can change the count, unless impaired', () => {
  const state = buildGame(
    [['Ann', 'spy'], ['Ben', 'recluse'], ...seats.slice(2)],
    [
      ...day,
      { type: 'PlayerDied', playerId: 'ann', cause: 'other' },
      { type: 'Executed', playerId: 'ben' },
      visits(trio, 'eve'),
      night,
    ],
  );
  const choice = duchessChoices(state, 2, { wrong: '0' })!;
  expect(choice.options.map((o) => o.value).sort()).toEqual([1, 2, 3]);
  expect(choice.evil).toBeNull();
  expect(choice.result).toBeNull();
  expect(duchessChoices(state, 2, { evil: '3', wrong: '0' })?.result).toMatchObject({
    evil: 3,
    wrong: 0,
  });
  const impaired = apply(state, impair('ann', 'Poisoned'), impair('ben', 'Drunk'));
  expect(duchessChoices(impaired, 2)?.evil).toBe(2);
});

it('replays a private handoff at a time and leaves normal wakes and Chambermaid information alone', () => {
  const state = buildGame(seats, [...day, visits(trio), night, done('dusk')]);
  const result = duchessChoices(state, 2, { falseInfoId: 'ben', wrong: '3' })!.result!;
  const ready = apply(state, { ...done('duchess'), result });
  expect(
    plan(ready)
      .slice(2, 5)
      .map((s) => s.duchess),
  ).toEqual([
    { number: 1, incorrect: false },
    { number: 3, incorrect: true },
    { number: 1, incorrect: false },
  ]);
  expect(currentStep(ready, plan(ready), 2)?.actorIds).toEqual(['ann']);
  const second = apply(ready, done('duchess-visit-1'));
  expect(currentStep(second, plan(second), 2)?.actorIds).toEqual(['ben']);
  const finished = apply(second, done('duchess-visit-2'), done('duchess-visit-3'));
  expect(wokeTonight(finished, 2).size).toBe(0);
  expect(plan(finished).some((s) => s.characterId === 'empath')).toBe(true);
  expect(currentStep(finished, plan(finished), 2)?.characterId).not.toBe('duchess');
});

it('checks the group again after a departure and preserves answers already in progress', () => {
  const state = buildGame([...seats, ['Kim', 'butcher', 'evil']], day);
  const leave = { type: 'TravellerLeft', playerId: 'kim' } as const;
  const fewer = apply(state, visits([...trio, 'kim']), leave);
  expect(duchessGroup(fewer, 1)).toMatchObject({ ready: false, changed: true });
  expect(duchessChoices(apply(fewer, night), 2)).toBeNull();
  expect(duchessGroup(apply(fewer, changeVolunteers(fewer)), 1).ready).toBe(true);
  const three = apply(state, visits(['ann', 'eve', 'kim'], 'ann'), night);
  expect(duchessChoices(apply(three, leave), 2)).toBeNull();
  const result = duchessChoices(three, 2, { wrong: '0' })!.result!;
  const during = apply(three, { ...done('duchess'), result }, done('duchess-visit-1'), leave);
  expect(
    plan(during)
      .filter((s) => s.duchess)
      .map((s) => s.duchess?.number),
  ).toEqual([0, 2]);
});

it('clears the group on removal and rejects invalid groups and numbers', () => {
  const state = buildGame(seats, day);
  const off = apply(state, visits(trio), remove);
  expect(note(off)).toBeUndefined();
  expect(duchessChoices(apply(off, add, night), 2)).toBeNull();
  expect(() => apply(off, visits(trio))).toThrow();
  for (const invalid of [
    visits(['ann', 'ann', 'ben']),
    visits(['nobody']),
    visits(trio, 'cal'),
    visits(['ann'], 'ann'),
  ]) {
    expect(() => apply(state, invalid)).toThrow();
  }
  const second = apply(state, visits(trio), night);
  expect(() => apply(second, visits(trio))).toThrow();
  const result = duchessChoices(second, 2, { falseInfoId: 'ben', wrong: '0' })!.result!;
  expect(() => apply(second, { ...done('duchess'), result: { ...result, wrong: 1 } })).toThrow();
});
