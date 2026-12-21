import { expect, it } from 'vitest';
import { getScript } from '../../../data/scripts';
import type { GameEvent } from '../../model/events';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { validateSetup } from '../../setup/validate';
import { resolveDemonKill, resolveDemonKills } from '../../resolution/demonKill';
import { angelAtDawn, angelCases, angelDue, angelDawnEvents } from '../../selectors/angel';

const table: SeatSpec[] = [
  ['Will', 'chef'],
  ['Eve', 'imp'],
  ['Max', 'poisoner'],
  ['Jen', 'empath'],
  ['Anna', 'slayer'],
  ['Nick', 'butcher', 'good'],
];
const angel = { type: 'StorytellerCharacterAdded', characterId: 'angel' } as const;
const protect = (...playerIds: string[]): GameEvent => ({ type: 'AngelProtectionSet', playerIds });
const die = (playerId: string): GameEvent => ({ type: 'PlayerDied', cause: 'demon', playerId });
const remind = {
  type: 'AngelConsequenceSet',
  deathIndex: 0,
  reminder: { playerId: 'eve', when: 'night', note: 'Miss one attack' },
} as const;
const dusk = { type: 'NightStarted', night: 2 } as const;
const day = until({ kind: 'day', day: 1 });

const attack = { ...remind, reminder: { ...remind.reminder, attack: true } };
it('gives the Storyteller control at the next attack and honours normal protection on redirects', () => {
  const before = buildGame(
    [...table, ['Pat', 'monk']],
    [angel, protect('will'), ...day, dusk, die('will'), attack],
  );
  const act = (state: typeof before, answers: Record<string, string>) =>
    resolveDemonKill(state, 'eve', 'jen', answers, () => 'new');
  expect(act(before, {}).decisions).toHaveLength(0);
  const next = apply(before, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
  expect(act(next, {}).events).toEqual([]);
  const normal = apply(next, ...act(next, { 'angel-0': 'normal' }).events);
  expect(normal.players.jen!.alive).toBe(false);
  expect(angelCases(normal)).toHaveLength(1);
  const redirect = { 'angel-0': 'redirect', 'angel-0-target': 'max' };
  expect(act(next, { ...redirect, 'angel-0-target': 'anna' }).events).toEqual([]);
  const redirected = apply(next, ...act(next, redirect).events);
  expect(redirected.players.max!.alive).toBe(false);
  expect(redirected.players.jen!.alive).toBe(true);
  expect(angelCases(redirected)).toHaveLength(0);
  const safe = apply(next, {
    type: 'ReminderAdded',
    reminderId: 'safe',
    playerId: 'max',
    label: 'Safe',
    sourceCharacterId: 'monk',
    sourcePlayerId: 'pat',
    expires: 'dawn',
  });
  expect(apply(safe, ...act(safe, redirect).events).players.max!.alive).toBe(true);
});

it('can cancel just one attack of a multi-attack turn', () => {
  const state = buildGame(table, [angel, protect('will'), ...day, die('will'), attack, dusk]);
  const outcome = resolveDemonKills(
    state,
    'eve',
    ['anna', 'jen'],
    { '1:angel-0': 'stop' },
    () => 'new',
  );
  const after = apply(state, ...outcome.events);
  expect(after.players.anna!.alive).toBe(true);
  expect(after.players.jen!.alive).toBe(false);
  expect(angelCases(after)).toEqual([]);
});

it('keeps a voting suggestion out of the current execution and the next discussion', () => {
  const state = buildGame(table, [
    angel,
    protect('will'),
    ...day,
    { type: 'Executed', playerId: 'will' },
    { ...remind, reminder: { playerId: 'jen', when: 'nominations', note: 'Skip the next vote' } },
  ]);
  expect(angelDue(state)).toEqual([]);
  const next = apply(state, dusk, { type: 'DawnReached', night: 2 });
  expect(angelDue(next)).toEqual([]);
  expect(angelDue(apply(next, { type: 'NominationsOpened' }))).toHaveLength(1);
});

it.each(['trouble-brewing', 'sects-and-violets', 'bad-moon-rising'])(
  'requires Angel protection in the actual game on %s and follows people',
  (script) => {
    const issues = (s: ReturnType<typeof buildGame>) =>
      validateSetup(s, getScript(script)).filter((i) => i.topic === 'angel');
    const setup = buildGame(table, [angel], script);
    expect(issues(setup)).toMatchObject([{ section: 'prep', severity: 'error' }]);
    const ready = apply(setup, protect('will', 'anna'), {
      type: 'CharactersSwapped',
      playerIds: ['will', 'eve'],
    });
    expect(issues(ready)).toEqual([]);
    expect(ready.angelProtected).toEqual(['will', 'anna']);
    expect(apply(ready, { type: 'PlayerUnseated', playerId: 'will' }).angelProtected).toEqual([
      'anna',
    ]);
    const removed = apply(ready, { type: 'StorytellerCharacterRemoved', characterId: 'angel' });
    expect(removed.angelProtected).toEqual([]);
    expect(issues(removed)).toEqual([]);
    expect(() => apply(setup, protect('unknown'))).toThrow();
    expect(() => apply(setup, protect('will', 'will'))).toThrow();
  },
);

it('prompts once per real death, including executions and exiles, never on survival, departure or apparent death', () => {
  const state = buildGame(table, [
    angel,
    protect('will', 'nick', 'anna', 'jen'),
    ...day,
    { type: 'Executed', playerId: 'will', survived: true },
    { type: 'PlayerSeemedToDie', playerId: 'anna', cause: 'demon' },
    { type: 'PlayerDied', playerId: 'jen', cause: 'left' },
    die('max'),
  ]);
  expect(angelCases(state)).toEqual([]);
  const two = apply(
    state,
    { type: 'Executed', playerId: 'will' },
    { type: 'Exiled', playerId: 'nick' },
  );
  expect(angelCases(two).map((c) => c.victimId)).toEqual(['will', 'nick']);
  expect(
    angelCases(apply(two, { type: 'PlayerRevived', playerId: 'will' })).map((c) => c.victimId),
  ).toEqual(['nick']);
});

it('schedules, edits and dismisses independent reminders, including after resurrection', () => {
  const night = buildGame(table, [
    angel,
    protect('will', 'jen'),
    ...day,
    dusk,
    die('will'),
    die('jen'),
    remind,
  ]);
  expect(angelCases(night)).toHaveLength(2);
  expect(angelDue(night, { kind: 'character', actorIds: ['eve'] })).toHaveLength(1);
  const nextDay = apply(night, { type: 'DawnReached', night: 2 });
  const next = apply(nextDay, { type: 'NightStarted', night: 3 });
  expect(angelDue(next, { kind: 'dusk', actorIds: [] })).toHaveLength(2);
  expect(angelDue(next, { kind: 'character', actorIds: ['max'] })).toHaveLength(1);
  const edited = apply(next, {
    ...remind,
    reminder: { playerId: 'max', when: 'day', note: 'One syllable at a time' },
  });
  expect(angelDue(edited, { kind: 'dawn', actorIds: [] })).toHaveLength(2);
  expect(angelDue(apply(edited, { type: 'DawnReached', night: 3 }))).toHaveLength(2);
  const done = apply(edited, { ...remind, reminder: null });
  expect(angelCases(done)).toHaveLength(1);
  expect(
    angelCases(
      apply(done, { type: 'PlayerResurrected', playerId: 'will', cause: 'professor' }, die('will')),
    ),
  ).toHaveLength(2);
});

it('retires at final three before day actions, quietly when no protected players remain', () => {
  const night = buildGame(table, [angel, protect('will'), ...day, dusk, die('jen')]);
  expect(angelAtDawn(night)).toBe('keep');
  const three = apply(night, die('max'));
  expect(angelAtDawn(three)).toBe('announce');
  const final = apply(three, ...angelDawnEvents(three, 2));
  expect(final.storytellerCharacters).not.toContain('angel');
  expect(
    angelCases(apply(final, { type: 'PlayerDied', playerId: 'will', cause: 'slayer' })),
  ).toEqual([]);
  const gone = apply(night, die('will'));
  expect(angelAtDawn(gone)).toBe('quiet');
  expect(angelCases(apply(gone, ...angelDawnEvents(gone, 2)))).toHaveLength(1);
});
