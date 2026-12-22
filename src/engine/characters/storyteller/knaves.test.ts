import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../../../data/scripts';
import { gameEventSchema, type GameEvent } from '../../model/events';
import { nightContext } from '../../night/brief';
import { resolveChoice } from '../../night/choice';
import { openingAnnouncements } from '../../setup/announcements';
import { readyForHandout } from '../../setup/handout';
import { validateSetup } from '../../setup/validate';
import { apply, buildGame, type SeatSpec } from '../../testing/builders';
import { nightBehaviour } from '../registry';
import { daySpeaker, nightSpeaker, canSwitchKnaves, knavesPair } from './knaves';

const seats: SeatSpec[] = [
  ['Bernie', 'empath'],
  ['Josh', 'monk'],
  ['Dom', 'poisoner'],
  ['Dan', 'fortuneteller'],
  ['Eve', 'imp'],
];
const hosts: GameEvent[] = [
  { type: 'StorytellerSet', rosterId: 'steve', name: 'Steve' },
  { type: 'StorytellerCharacterAdded', characterId: 'knaves' },
];
const pick = { type: 'KnavesSet', name: 'Alex', rosterId: 'alex', liar: 'first' } as const;
const night = { type: 'NightStarted', night: 1 } as const;
const swap = { type: 'KnavesSwitched' } as const;
const game = buildGame(seats, [...hosts, pick, night]);
const next = apply(game, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });

it('needs two different hosts before handout and never announces their jobs', () => {
  const setup = buildGame(seats, hosts);
  const issues = validateSetup(setup, TROUBLE_BREWING).filter((i) => i.topic === 'knaves');
  expect(issues).toHaveLength(1);
  expect(readyForHandout(setup, issues)).toBe(false);
  expect(() => apply(setup, { ...pick, rosterId: 'steve' })).toThrow();
  expect(() => apply(setup, { ...pick, name: 'Josh', rosterId: null })).toThrow();
  const ready = apply(setup, pick);
  expect(validateSetup(ready, TROUBLE_BREWING).filter((i) => i.topic === 'knaves')).toEqual([]);
  const publicWords = openingAnnouncements(ready, TROUBLE_BREWING);
  expect(publicWords).toEqual(
    openingAnnouncements(apply(ready, { ...pick, liar: 'second' }), TROUBLE_BREWING),
  );
  expect(JSON.stringify(publicWords)).toContain('Steve and Alex');
  expect(
    apply(ready, { type: 'StorytellerCharacterRemoved', characterId: 'knaves' }).knaves,
  ).toBeNull();
  expect(apply(ready, { type: 'StorytellerSet', rosterId: 'new', name: 'Nick' }).knaves).toBeNull();
  expect(gameEventSchema.safeParse({ ...pick, liar: 'both' }).success).toBe(false);
  expect(gameEventSchema.parse(pick)).toEqual(pick);
});

it('takes separate choices before a shared reveal and keeps the real card private if one gets a lie', () => {
  const ctx = nightContext(game, 1, game.players.dom!, () => 'test');
  const step = nightBehaviour('eviltwin', 1);
  expect(nightSpeaker(ctx, step, [], 'second', 'josh')).toMatchObject({ waiting: true });
  expect(nightSpeaker(ctx, step, [], 'second', 'josh', 'first')).toMatchObject({
    waiting: false,
    manual: true,
  });
  expect(nightSpeaker(ctx, step, [], 'second', 'josh', 'second')).toMatchObject({
    waiting: false,
    manual: false,
  });
  expect(nightSpeaker(ctx, nightBehaviour('spy', 1), [], 'first')).toMatchObject({ manual: true });
});

it('allows no swap or one swap at dusk only, including on replay', () => {
  expect(canSwitchKnaves(next)).toBe(true);
  const skipped = apply(next, {
    type: 'NightStepCompleted',
    night: 2,
    stepId: 'dusk',
    result: { kind: 'done' },
  });
  expect(() => apply(skipped, swap)).toThrow();
  expect(knavesPair(skipped)?.lies.name).toBe('Steve');
  expect(() => apply(apply(game, { type: 'DawnReached', night: 1 }), swap)).toThrow();
  const swapped = apply(next, gameEventSchema.parse(swap));
  expect(knavesPair(swapped)).toMatchObject({
    switchedAt: 2,
    lies: { name: 'Alex' },
    truth: { name: 'Steve' },
  });
  expect(() => apply(swapped, swap)).toThrow();
  expect(() => apply(swapped, pick)).toThrow();
  const again = apply(
    swapped,
    { type: 'DawnReached', night: 2 },
    { type: 'NightStarted', night: 3 },
  );
  expect(canSwitchKnaves(again)).toBe(false);
  expect(() => apply(again, swap)).toThrow();
});

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'asks on every clue on %s and flips who has to lie',
  (script) => {
    const state = buildGame(seats, [...hosts, pick, night], script);
    const step = nightBehaviour('empath', 1);
    if (step?.kind !== 'number') throw Error('Expected Empath');
    for (const current of [state, apply(state, swap)]) {
      const ctx = nightContext(current, 1, current.players.bernie!, () => 'test');
      expect(nightSpeaker(ctx, step, [], null)?.instruction).toBeNull();
      for (const speaker of ['first', 'second'] as const) {
        const choice = nightSpeaker(ctx, step, [], speaker)!;
        const answer = step.answer({ ...ctx, knavesLie: choice.lie });
        if (speaker === current.knaves?.liar) {
          expect(answer).toMatchObject({ truth: null, reference: 1, avoid: [1] });
          expect(answer.suggestions?.map((o) => o.value)).toEqual([0, 2]);
        } else expect(answer.truth).toBe(1);
        expect(nightSpeaker({ ...ctx, sober: false }, step, [], speaker)?.instruction?.rule).toBe(
          'any',
        );
        expect(
          nightSpeaker({ ...ctx, falseInfo: true }, step, [], speaker)?.instruction?.rule,
        ).toBe('false');
        expect(nightSpeaker({ ...ctx, trueInfo: true }, step, [], speaker)?.instruction?.rule).toBe(
          'true',
        );
      }
    }
  },
);

it('asks after a Fortune Teller choice and leaves the Monk and ordinary introductions alone', () => {
  const ctx = nightContext(next, 2, next.players.dan!, () => 'test');
  const step = nightBehaviour('fortuneteller', 2);
  if (step?.kind !== 'choose') throw Error('Expected Fortune Teller');
  const targets = ['eve', 'josh'];
  expect(nightSpeaker(ctx, step, [], 'first')).toBeNull();
  expect(nightSpeaker(ctx, nightBehaviour('monk', 2), ['josh'], 'first')).toBeNull();
  expect(nightSpeaker(ctx, undefined, [], 'first')).toBeNull();
  const choice = nightSpeaker(ctx, step, targets, 'first')!;
  expect(
    resolveChoice({ ...ctx, knavesLie: choice.lie }, step, targets, {}, null).yesNo,
  ).toMatchObject({ truth: null, avoid: [true], reference: true });
});

it('keeps the new jobs during daytime visits', () => {
  const day = apply(next, swap, { type: 'DawnReached', night: 2 });
  expect(daySpeaker(day, day.players.dan!, 'first')?.rule).toBe('truth');
  expect(daySpeaker(day, day.players.dan!, 'second')?.rule).toBe('lie');
});
