import { expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { gameEventSchema } from '../model/events';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { proposeDayAction } from './actions';
import { dayNotices } from './notices';
import { doomsayerCallers, doomsayerTargets } from './doomsayer';
import { abilityWorks } from '../selectors/status';

const seats: SeatSpec[] = [
  ['Ziggy', 'empath'],
  ['Josh', 'chef'],
  ['Dom', 'soldier'],
  ['Dan', 'poisoner'],
  ['Eve', 'imp'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'doomsayer' } as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'doomsayer' } as const;
const day = [add, ...until({ kind: 'day', day: 1 })];
const call = (state: GameState, playerId: string, answers: Record<string, string> = {}) =>
  proposeDayAction(state, { kind: 'doomsayer', playerId }, answers, () => 'reminder');
const note = (state: GameState) => dayNotices(state).find((n) => n.characterId === 'doomsayer');
const callers = (s: GameState) => doomsayerCallers(s).map((p) => p.id);
const poison = (playerId: string) =>
  ({
    type: 'ReminderAdded',
    playerId,
    sourceCharacterId: 'poisoner',
    sourcePlayerId: null,
    label: 'Poisoned',
    reminderId: playerId,
    expires: 'never',
  }) as const;

it.each(['trouble-brewing', 'sects-and-violets', 'bad-moon-rising'])(
  'asks for the caller then a living teammate in both parts of the day on %s',
  (script) => {
    const start = buildGame(seats, day, script);
    expect(note(start)?.act?.kind).toBe('doomsayer');
    const pending = call(start, 'ziggy');
    expect(pending.decisions[0]?.options.map((o) => o.value)).toEqual(['ziggy', 'josh', 'dom']);
    expect(pending.events).toEqual([]);
    expect(call(start, 'ziggy', { target: 'dan' }).events).toEqual([]);
    const first = call(start, 'ziggy', { target: 'josh' });
    expect(first.events.map((e) => gameEventSchema.parse(e))).toEqual([
      { type: 'DoomsayerCalled', callerId: 'ziggy', targetId: 'josh', alignment: 'good' },
      { type: 'PlayerDied', playerId: 'josh', cause: 'doomsayer' },
    ]);
    const after = apply(start, ...first.events, { type: 'NominationsOpened' });
    expect(note(after)?.act?.kind).toBe('doomsayer');
    expect(after.executions).toEqual([]);
    expect(abilityWorks(after, 'ziggy')).toBe(true);
    expect(call(after, 'ziggy', { target: 'dom' }).blocked).toBeTruthy();
    expect(call(after, 'josh').blocked).toBeTruthy();
    expect(call(after, 'dom', { target: 'josh' }).events).toEqual([]);
    expect(call(after, 'dom', { target: 'ziggy' }).events).toHaveLength(2);
    expect(call(after, 'dan').decisions[0]?.options.map((o) => o.value)).toEqual(['dan', 'eve']);
    const last = call(after, 'dan', { target: 'dan' });
    const three = apply(after, ...last.events);
    expect(note(three)).toBeUndefined();
    expect(call(three, 'dom').blocked).toBeTruthy();
    expect(three.doomsayerCalls).toHaveLength(2);
    // Undo drops exactly the single confirmed call and its consequences.
    expect(callers(after)).toEqual(['dom', 'dan', 'eve']);
    expect(callers(start)).toContain('ziggy');
  },
);

it('follows the player through removal, new days, seat changes, resurrection and new alignments', () => {
  const start = buildGame(seats, day);
  const used = apply(start, ...call(start, 'ziggy', { target: 'ziggy' }).events, remove);
  expect(callers(used)).toEqual([]);
  expect(callers(apply(used, add, { type: 'NightStarted', night: 2 }))).toEqual([]);
  const back = apply(
    used,
    add,
    { type: 'NightStarted', night: 2 },
    { type: 'PlayerResurrected', playerId: 'ziggy', cause: 'professor' },
    { type: 'CharacterChanged', playerId: 'ziggy', characterId: 'artist', cause: 'pithag' },
    { type: 'AlignmentChanged', playerId: 'dom', alignment: 'evil', cause: 'goon' },
    { type: 'DawnReached', night: 2 },
    { type: 'SeatsSwapped', playerIds: ['dom', 'ziggy'] },
  );
  expect(callers(back)).not.toContain('ziggy');
  expect(callers(back)).toContain('dom');
  expect(doomsayerTargets(back, 'dom', 'evil').map((p) => p.id)).toEqual(['dom', 'dan', 'eve']);
  expect(back.doomsayerCalls[0]?.day).toBe(1);
});

it('lets the Storyteller decide how the Spy and Recluse register, as callers and as targets', () => {
  const s = buildGame([['Ziggy', 'spy'], ['Josh', 'recluse'], ...seats.slice(2)], day);
  expect(call(s, 'ziggy', { target: 'dom' }).events).toEqual([]);
  expect(call(s, 'ziggy').decisions[0]?.options.map((o) => o.value)).toEqual(['evil', 'good']);
  expect(call(s, 'ziggy', { side: 'good', target: 'dom' }).events[0]).toMatchObject({
    alignment: 'good',
  });
  expect(call(s, 'josh', { side: 'evil', target: 'dan' }).events[0]).toMatchObject({
    alignment: 'evil',
  });
  expect(call(s, 'dan', { target: 'josh' }).events).toHaveLength(2);
  expect(call(s, 'dom', { target: 'ziggy' }).events).toHaveLength(2);
  const impaired = apply(s, poison('ziggy'), poison('josh'));
  expect(call(impaired, 'ziggy', { target: 'dom' }).events).toEqual([]);
  expect(call(impaired, 'ziggy', { target: 'dan' }).events).toHaveLength(2);
  expect(call(impaired, 'dan', { target: 'josh' }).events).toEqual([]);
});

it('spends the call even if the Fool survives, independently of the caller’s ability', () => {
  const state = buildGame([['Ziggy', 'drunk', 'monk'], ['Josh', 'fool'], ...seats.slice(2)], day);
  const first = apply(state, ...call(state, 'ziggy', { target: 'josh' }).events);
  expect(first.players.josh?.alive).toBe(true);
  expect(callers(first)).not.toContain('ziggy');
  expect(callers(first)).toContain('josh');
  const second = apply(first, ...call(first, 'dom', { target: 'josh' }).events);
  expect(second.players.josh?.alive).toBe(false);
});

it('counts Travellers but excludes a Zombuul registering as dead', () => {
  const start = buildGame(
    [
      ['A', 'chef'],
      ['B', 'monk'],
      ['C', 'zombuul'],
      ['D', 'mastermind'],
      ['E', 'thief', 'evil'],
    ],
    day,
  );
  const four = apply(start, ...call(start, 'd', { target: 'c' }).events);
  expect(four.players.c?.registersDead).toBe(true);
  expect(callers(four)).toEqual(['a', 'b', 'e']);
  expect(doomsayerTargets(four, 'e', 'evil').map((p) => p.id)).toEqual(['d', 'e']);
  const three = apply(four, { type: 'TravellerLeft', playerId: 'e' });
  expect(callers(three)).toEqual([]);
});

it('shows the actual Demon death outcome and waits for a Sweetheart choice', () => {
  const state = buildGame(seats, day);
  expect(call(state, 'dan', { target: 'eve' }).win?.winner).toBe('good');
  const heir = buildGame([...seats, ['Ann', 'scarletwoman']], day);
  const outcome = call(heir, 'dan', { target: 'eve' });
  expect(outcome.win).toBeNull();
  expect(apply(heir, ...outcome.events).players.ann?.characterId).toBe('imp');
  const changed = buildGame([...seats, ['Ann', 'sweetheart']], day);
  expect(call(changed, 'dom', { target: 'ann' }).decisions.map((d) => d.id)).toEqual([
    'target',
    'sweetheart',
  ]);
});

it('rejects invalid or repeated calls when replaying a saved game', () => {
  const start = buildGame(seats, day);
  const event = {
    type: 'DoomsayerCalled',
    callerId: 'ziggy',
    targetId: 'dom',
    alignment: 'good',
  } as const;
  expect(() => apply(start, event, event)).toThrow();
  expect(() => apply(start, remove, event)).toThrow();
  expect(() => apply(start, { ...event, targetId: 'eve' })).toThrow();
  expect(() => apply(start, { ...event, callerId: 'nobody' })).toThrow();
  expect(() => apply(start, { ...event, alignment: 'evil' })).toThrow();
});
