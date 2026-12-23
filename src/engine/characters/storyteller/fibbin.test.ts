import { expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../../data/scripts';
import { dayNotices } from '../../day/notices';
import { noteText } from '../../day/note';
import type { GameState } from '../../model/state';
import { nightContext } from '../../night/brief';
import { resolveChoice } from '../../night/choice';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { nightBehaviour } from '../registry';
import { abnormalSinceDawn } from '../snv/mathematician';
import { canUseFibbin, fibbinAtNight, spendFibbin, fibbinForAnswer } from './fibbin';
import { fibbinUse } from '../../selectors/storyteller';
import { grandchildren } from '../../resolution/kill';
import { sceneOf } from '../../history/recapScene';

const add = { type: 'StorytellerCharacterAdded', characterId: 'fibbin' } as const;
const first = { type: 'NightStarted', night: 1 } as const;
const dawn = { type: 'DawnReached', night: 1 } as const;
const second = { type: 'NightStarted', night: 2 } as const;
const seats: SeatSpec[] = [
  ['Ben', 'empath'],
  ['Cara', 'fortuneteller'],
  ['Eve', 'imp'],
  ['Dan', 'poisoner'],
  ['Ann', 'chef'],
];
const id = () => 'mark';
const ctx = (state: GameState, actor = 'ben') => nightContext(state, 1, state.players[actor]!, id);
const offer = (state: GameState, role = 'empath', actor = 'ben', choices: string[] = []) =>
  fibbinAtNight(ctx(state, actor), nightBehaviour(role, 1), choices);

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'spends one optional use across the entire game on %s',
  (script) => {
    const base = buildGame(seats, [first], script);
    expect(offer(base)).toBe(false);
    const state = apply(base, add);
    expect(offer(state)).toBe(true);
    const draft = { ...ctx(state), fibbin: true };
    const result = { kind: 'number', value: 1 } as const;
    expect(fibbinForAnswer(ctx(state), result)).toEqual([]);
    expect(fibbinForAnswer(draft, { kind: 'done' })).toEqual([]);
    expect(fibbinForAnswer(draft, { kind: 'declined' })).toEqual([]);
    const mark = fibbinForAnswer(draft, result);
    const spent = apply(state, ...mark, ...mark, {
      type: 'NightStepCompleted',
      stepId: 'empath',
      night: 1,
      result,
    });
    expect(spent.reminders.filter((r) => r.sourceCharacterId === 'fibbin')).toHaveLength(1);
    expect(fibbinUse(spent)).toMatchObject({ playerId: 'ben', phase: { kind: 'night', night: 1 } });
    expect(abilityWorks(spent, 'ben')).toBe(true);
    expect(abilityUsed(spent, 'ben', 'empath')).toBe(false);
    expect(offer(spent, 'chef', 'ann')).toBe(false);
    const day = apply(
      spent,
      dawn,
      { type: 'StorytellerCharacterRemoved', characterId: 'fibbin' },
      add,
    );
    expect(spendFibbin(day, day.players.ann!, id)).toEqual([]);
    const later = apply(day, second);
    expect(offer(later)).toBe(false);
    expect(abnormalSinceDawn(spent, 1, 'ann').map((a) => a.playerId)).toContain('ben');
    expect(abnormalSinceDawn(later, 2, 'ann')).toEqual([]);
    expect(offer(state)).toBe(true);
  },
);

it('respects actual alignment and mandatory answers, including changes and poisoning', () => {
  const state = buildGame(seats, [add, first]);
  const evil = apply(state, {
    type: 'AlignmentChanged',
    playerId: 'ben',
    alignment: 'evil',
    cause: 'other',
  });
  expect(offer(evil)).toBe(false);
  expect(
    offer(
      apply(evil, { type: 'AlignmentChanged', playerId: 'ben', alignment: 'good', cause: 'other' }),
    ),
  ).toBe(true);
  expect(
    offer(
      apply(state, {
        type: 'CharacterChanged',
        playerId: 'eve',
        characterId: 'vortox',
        cause: 'pithag',
      }),
    ),
  ).toBe(false);
  for (const [sourceCharacterId, label] of [
    ['barista', 'Sober & Healthy'],
    ['poisoner', 'Poisoned'],
    ['sailor', 'Drunk'],
  ] as const) {
    expect(
      offer(
        apply(state, {
          type: 'ReminderAdded',
          playerId: 'ben',
          sourcePlayerId: null,
          sourceCharacterId,
          label,
          reminderId: id(),
          expires: 'dusk',
        }),
      ),
    ).toBe(false);
  }
});

it('shows the truth for reference without choosing the false answer or disabling the ability', () => {
  const state = buildGame(seats, [add, first]);
  const empath = nightBehaviour('empath', 1);
  if (empath?.kind !== 'number') throw new Error('Expected number');
  const answer = empath.answer({ ...ctx(state), fibbin: true });
  expect(answer.truth).toBeNull();
  expect(answer.reference).toBe(0);
  expect(answer.avoid).toEqual([0]);
  expect(answer.suggestions?.map((o) => o.value)).toEqual([1, 2]);
  expect(empath.answer(ctx(state)).truth).toBe(0);
});

it('only offers information after the player chooses, never a Monk protection or a Goon-impaired answer', () => {
  const state = buildGame([...seats, ['Max', 'goon']], [add, first]);
  expect(offer(state, 'fortuneteller', 'cara')).toBe(false);
  expect(offer(state, 'fortuneteller', 'cara', ['ben', 'max'])).toBe(false);
  expect(offer(state, 'fortuneteller', 'cara', ['ben', 'eve'])).toBe(true);
  expect(fibbinAtNight(ctx(state), nightBehaviour('monk', 2), ['ann'])).toBe(false);
  const fortune = nightBehaviour('fortuneteller', 1);
  if (fortune?.kind !== 'choose') throw new Error('Expected choice');
  expect(
    resolveChoice({ ...ctx(state, 'cara'), fibbin: true }, fortune, ['ben', 'eve'], {}, null).yesNo
      ?.avoid,
  ).toEqual([true]);
});

it('remains spent after a good Apprentice with an information ability leaves', () => {
  const state = buildGame(
    [...seats, ['Bo', 'apprentice', 'good']],
    [
      add,
      first,
      { type: 'AbilityGained', playerId: 'bo', characterId: 'empath', cause: 'apprentice' },
    ],
  );
  expect(offer(state, 'empath', 'bo')).toBe(true);
  const left = apply(
    state,
    ...spendFibbin(state, state.players.bo!, id),
    dawn,
    { type: 'TravellerLeft', playerId: 'bo' },
    second,
  );
  expect(offer(left)).toBe(false);
});

it('permits an intentionally false starting clue for this holder only', () => {
  const state = buildGame(
    [...seats, ['Joe', 'washerwoman']],
    [
      add,
      first,
      {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        shownCharacterId: 'chef',
        playerIds: ['ben', 'dan'],
      },
    ],
  );
  const error = (s: GameState, player?: string) =>
    validateSetup(s, TROUBLE_BREWING, player).some(
      (i) => i.topic === 'washerwoman' && i.severity === 'error',
    );
  expect(error(state)).toBe(true);
  expect(error(state, 'ben')).toBe(true);
  expect(error(state, 'joe')).toBe(false);
  expect(
    error(
      apply(state, {
        type: 'StartingInfoSet',
        characterId: 'washerwoman',
        shownCharacterId: 'chef',
        playerIds: ['ben', 'ann'],
      }),
      'joe',
    ),
  ).toBe(true);
});

it('shares the same use between daytime visits, nominations and later nights', () => {
  const day = buildGame(
    [...seats, ['Sal', 'savant'], ['Art', 'artist']],
    [add, ...until({ kind: 'day', day: 1 })],
    'sects-and-violets',
  );
  const mentions = (s: GameState) =>
    dayNotices(s)
      .filter((n) => noteText(n.parts, s).includes('Fibbin'))
      .map((n) => n.characterId);
  expect(mentions(day)).toEqual(expect.arrayContaining(['savant', 'artist']));
  const used = apply(day, ...spendFibbin(day, day.players.sal!, id), {
    type: 'SavantTold',
    savantId: 'sal',
    statements: ['One', 'Two'],
    truths: [true, true],
  });
  expect(mentions(used)).toEqual([]);
  expect(canUseFibbin(apply(used, { type: 'NominationsOpened' }), used.players.art!)).toBe(false);
  expect(offer(apply(used, second))).toBe(false);
  expect(abnormalSinceDawn(apply(used, second), 2, 'ben').map((a) => a.playerId)).toContain('sal');
});

it('a false character does not change the grandchild and the review identifies the recipient', () => {
  const state = buildGame(
    [
      ['Ann', 'grandmother'],
      ['Ben', 'sailor'],
      ['Eve', 'po'],
    ],
    [add, first],
    'bad-moon-rising',
  );
  const answer = { kind: 'players' as const, playerIds: ['ben'], shownCharacterId: 'gambler' };
  const effects = fibbinForAnswer({ ...ctx(state, 'ann'), fibbin: true }, answer);
  const after = apply(state, ...effects, {
    type: 'NightStepCompleted',
    night: 1,
    stepId: 'grandmother',
    result: answer,
  });
  expect(grandchildren(after)[0]?.grandchild).toBe('ben');
  expect(after.players.ben?.characterId).toBe('sailor');
  expect(noteText(sceneOf(state, after, effects).rest()[0]!, after)).toMatch(
    /Ann.*incorrect information.*Fibbin/,
  );
});

it('a player who dies still gets an eligible Ravenkeeper clue, which spends the use even if they later return', () => {
  const state = buildGame(
    [
      ['Ben', 'ravenkeeper'],
      ['Eve', 'imp'],
    ],
    [add, first, dawn, second, { type: 'PlayerDied', playerId: 'ben', cause: 'demon' }],
  );
  const wake = nightContext(state, 2, state.players.ben!, id);
  expect(fibbinAtNight(wake, nightBehaviour('ravenkeeper', 2), ['eve'])).toBe(true);
  const after = apply(
    state,
    ...fibbinForAnswer(
      { ...wake, fibbin: true },
      { kind: 'character', playerIds: ['eve'], characterId: 'chef' },
    ),
    { type: 'PlayerRevived', playerId: 'ben' },
  );
  expect(canUseFibbin(after, after.players.ben!)).toBe(false);
});
