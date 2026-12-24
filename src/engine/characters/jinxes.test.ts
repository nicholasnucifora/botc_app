import { expect, it } from 'vitest';
import type { StepResult } from '../model/events';
import type { GameState } from '../model/state';
import { nightContext } from '../night/brief';
import { resolveChoice } from '../night/choice';
import { resolveDemonKill } from '../resolution/demonKill';
import { executePlayer } from '../resolution/kill';
import { detectWin, duskWin } from '../resolution/wins';
import { alignmentOf } from '../selectors/players';
import { abilityWorks, hasAbility } from '../selectors/status';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { nightBehaviour } from './registry';
import { abnormalSinceDawn } from './snv/mathematician';

const night = (seats: SeatSpec[]) => buildGame(seats, until({ kind: 'night', night: 2 }));
let n = 0;
const id = () => `r${++n}`;
const ctx = (state: GameState) => nightContext(state, 2, state.players.ann!, id);
const step = (stepId: string, result: StepResult) =>
  ({ type: 'NightStepCompleted', night: 2, stepId, result }) as const;
function choose(state: GameState, choices: string[]) {
  const behaviour = nightBehaviour(state.players.ann!.characterId!, 2);
  if (behaviour?.kind !== 'choose') throw new Error('Expected a choice');
  return resolveChoice(ctx(state), behaviour, choices, {}, null);
}

it('Sage can be shown a healthy Recluse in place of the Demon, even a dead Recluse', () => {
  const state = apply(
    night([
      ['Ann', 'sage'],
      ['Bea', 'recluse'],
      ['Dan', 'imp'],
    ]),
    { type: 'PlayerDied', playerId: 'ann', cause: 'demon' },
  );
  const sage = nightBehaviour('sage', 2);
  if (sage?.kind !== 'players') throw new Error('Expected Sage');
  const answer = sage.answer(ctx(state));
  expect(answer.truth).toBe('dan');
  expect(answer.options.map((o) => o.value)).toEqual(['bea']);
  expect(
    sage.answer(ctx(apply(state, { type: 'PlayerDied', playerId: 'bea', cause: 'other' }))).options,
  ).toHaveLength(1);
  const poisoned = apply(state, {
    type: 'ReminderAdded',
    reminderId: id(),
    playerId: 'bea',
    sourceCharacterId: 'poisoner',
    sourcePlayerId: null,
    label: 'Poisoned',
    expires: 'dusk',
  });
  expect(sage.answer(ctx(poisoned)).options).toEqual([]);
  expect(sage.answer({ ...ctx(state), trueInfo: true }).options).toEqual([]);
  expect(sage.answer({ ...ctx(state), falseInfo: true }).avoid).toEqual(['dan']);
});

it('a Fang Gu jump leaves only the new Fang Gu, even with five alive and a Scarlet Woman', () => {
  const state = night([
    ['Ann', 'fanggu'],
    ['Bea', 'scarletwoman'],
    ['Cal', 'drunk', 'chef'],
    ['Dan', 'empath'],
    ['Eve', 'monk'],
  ]);
  const after = apply(state, ...resolveDemonKill(state, 'ann', 'cal', {}, id).events);
  expect(after.players.ann?.alive).toBe(false);
  expect(after.players.bea?.characterId).toBe('scarletwoman');
  expect(after.players.cal?.characterId).toBe('fanggu');
});

it('only an already evil player turned into a Goon by the Pit-Hag is barred from turning good', () => {
  const state = night([
    ['Ann', 'monk'],
    ['Bea', 'spy'],
    ['Cal', 'pithag'],
  ]);
  const change = {
    type: 'CharacterChanged',
    playerId: 'bea',
    cause: 'pithag',
    characterId: 'goon',
  } as const;
  const evil = apply(state, change);
  const after = apply(evil, ...choose(evil, ['bea']).events);
  expect(abilityWorks(after, 'ann')).toBe(false);
  expect(alignmentOf(after.players.bea!)).toBe('evil');
  const normal = apply(
    state,
    { type: 'AlignmentChanged', playerId: 'bea', alignment: 'good', cause: 'other' },
    change,
    { type: 'AlignmentChanged', playerId: 'bea', alignment: 'evil', cause: 'goon' },
  );
  expect(alignmentOf(apply(normal, ...choose(normal, ['bea']).events).players.bea!)).toBe('good');
  const other = apply(state, { ...change, cause: 'barber' });
  expect(alignmentOf(apply(other, ...choose(other, ['bea']).events).players.bea!)).toBe('good');
});

it('the Chambermaid counts the Mathematician who wakes later, once only, excluding skipped or dead players', () => {
  const state = night([
    ['Ann', 'chambermaid'],
    ['Bea', 'mathematician'],
    ['Cal', 'soldier'],
  ]);
  const count = (s: GameState) => choose(s, ['bea', 'cal']).number?.truth;
  expect(count(state)).toBe(1);
  expect(count(apply(state, step('mathematician', { kind: 'number', value: 0 })))).toBe(1);
  expect(count(apply(state, step('mathematician', { kind: 'done' })))).toBe(0);
  expect(count(apply(state, { type: 'PlayerDied', playerId: 'bea', cause: 'demon' }))).toBe(0);
});

it('the Mathematician is prompted to judge whether the Drunk actually got false info or failed', () => {
  const state = night([
    ['Ann', 'mathematician'],
    ['Bea', 'drunk', 'empath'],
    ['Cal', 'imp'],
  ]);
  const answer = step('empath', { kind: 'number', value: 0 });
  expect(
    abnormalSinceDawn(apply(state, answer, step('empath-twice', answer.result)), 2, 'ann'),
  ).toEqual([{ playerId: 'bea', why: expect.stringMatching(/Drunk.*only if/i) }]);
  expect(abnormalSinceDawn(apply(state, step('empath', { kind: 'done' })), 2, 'ann')).toEqual([]);
});

it('the Mathematician compares the Lunatic’s targets to the real attacks, not the deaths', () => {
  const state = apply(
    night([
      ['Ann', 'mathematician'],
      ['Bea', 'lunatic'],
      ['Cal', 'po'],
      ['Dan', 'chef'],
    ]),
    step('lunatic', { kind: 'choice', playerIds: ['dan'] }),
  );
  const flagged = (playerIds: string[]) =>
    abnormalSinceDawn(apply(state, step('po', { kind: 'choice', playerIds })), 2, 'ann').map(
      (a) => a.playerId,
    );
  expect(flagged(['ann'])).toEqual(['bea']);
  expect(flagged(['dan'])).toEqual([]);
  expect(flagged([])).toEqual(['bea']);
});

it('the executed Vigormortis leaves their killed Mastermind active for the final day, but neighbour poison ends', () => {
  const state = night([
    ['Ann', 'vigormortis'],
    ['Bea', 'mastermind'],
    ['Cal', 'chef'],
    ['Dan', 'empath'],
    ['Eve', 'monk'],
    ['Fin', 'washerwoman'],
  ]);
  const day = apply(
    state,
    ...resolveDemonKill(state, 'ann', 'bea', { vigormortis: 'cal' }, id).events,
    { type: 'DawnReached', night: 2 },
  );
  expect(day.players.bea?.alive).toBe(false);
  expect(hasAbility(day, 'bea')).toBe(true);
  expect(abilityWorks(day, 'cal')).toBe(false);
  const after = apply(day, ...executePlayer(day, 'ann', {}, id).events);
  expect(after.mastermind).toEqual({ day: 2, holders: ['bea'] });
  expect(hasAbility(after, 'bea')).toBe(true);
  expect(abilityWorks(after, 'cal')).toBe(true);
  const changed = apply(after, {
    type: 'CharacterChanged',
    playerId: 'bea',
    characterId: 'witch',
    cause: 'pithag',
  });
  expect(hasAbility(changed, 'bea')).toBe(false);
  expect(detectWin(changed)?.winner).toBe('good');
  expect(detectWin(after)).toBeNull();
  const final = apply(after, { type: 'NightStarted', night: 3 }, { type: 'DawnReached', night: 3 });
  expect(duskWin(final, 3)?.winner).toBe('good');
  const ordinary = apply(
    state,
    { type: 'PlayerDied', playerId: 'bea', cause: 'other' },
    { type: 'DawnReached', night: 2 },
  );
  expect(apply(ordinary, ...executePlayer(ordinary, 'ann', {}, id).events).mastermind).toBeNull();
});
