import { expect, it } from 'vitest';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../data/scripts';
import { gameEventSchema } from '../model/events';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import { randomBag, validateBag } from './bag';
import { bagCountGuide, bagCounts, legalTeamCounts } from './counts';
import { preparedBagEvents, preparedBagProblem, randomReadyBag } from './preparedBags';

const sentinel = ['sentinel'];
it('never randomly selects an impossible fifth Trouble Brewing Outsider', () => {
  const result = randomBag(TROUBLE_BREWING, 9, {
    keep: ['baron'],
    storytellerCharacters: sentinel,
    random: () => 0.5,
  });
  expect(result).not.toHaveProperty('problem');
});
it('does not let a second Drunk stand in for a fifth Outsider', () => {
  const issue = preparedBagProblem(TROUBLE_BREWING, {
    playerCount: 9,
    characterIds: [
      'imp',
      'baron',
      'chef',
      'empath',
      'saint',
      'drunk',
      'recluse',
      'butler',
      'drunk',
    ],
    drunkBelieves: 'soldier',
    storytellerCharacters: sentinel,
    bluffs: ['mayor', 'slayer', 'monk'],
    redHerring: null,
  });
  expect(issue).toMatch(/Drunk.*once/);
});

it.each([9, 12, 15])('explains the four-Outsider limit at %i with Baron and Sentinel', (n) => {
  const ids = ['baron'];
  const guide = bagCountGuide(TROUBLE_BREWING, n, ids, sentinel, bagCounts(ids), { sentinel: -1 })!;
  expect(guide.base.outsider).toBe(2);
  expect(guide.expected).toMatchObject({ outsider: 3, townsfolk: guide.base.townsfolk - 1 });
  expect(guide.changes.map((c) => [c.name, c.delta])).toEqual([
    ['Baron', 2],
    ['Sentinel', -1],
  ]);
  expect(guide.changes[1]!.options?.find((o) => o.delta === 1)?.reason).toMatch(/5 Outsiders.*4/);
  expect(legalTeamCounts(n, ids, sentinel, TROUBLE_BREWING).map((c) => c.outsider)).toEqual([4, 3]);
  const impossible = bagCountGuide(TROUBLE_BREWING, n, ids, sentinel, bagCounts(ids), {
    sentinel: 1,
  })!;
  expect(impossible.problem).toBeTruthy();
  expect(impossible.expected).toBeNull();
  expect(impossible.changes.map((c) => c.delta)).toEqual([2, 1]);
});

it('shows what the tokens imply before the whole bag is full, unless a target is set', () => {
  const ids = ['drunk', 'butler'];
  const auto = bagCountGuide(TROUBLE_BREWING, 8, ids, sentinel, bagCounts(ids))!;
  expect(auto.expected?.outsider).toBe(2);
  expect(auto.changes[0]).toMatchObject({ delta: 1, selected: undefined });
  const same = bagCountGuide(TROUBLE_BREWING, 8, ids, sentinel, bagCounts(ids), { sentinel: 0 })!;
  expect(same.expected?.outsider).toBe(1);
  expect(same.changes[0]).toMatchObject({ delta: 0, selected: 0 });
  const tf = ['chef', 'empath', 'mayor', 'ravenkeeper', 'soldier', 'monk'];
  expect(bagCountGuide(TROUBLE_BREWING, 8, tf, sentinel, bagCounts(tf))?.changes[0]?.delta).toBe(
    -1,
  );
});

it('applies the Demon before the Sentinel and never subtracts below zero', () => {
  const vig = bagCountGuide(
    SECTS_AND_VIOLETS,
    8,
    ['vigormortis'],
    sentinel,
    bagCounts(['vigormortis']),
  )!;
  expect(vig.changes[0]?.delta).toBe(-1);
  expect(vig.changes[1]?.options?.find((o) => o.delta === -1)?.reason).toMatch(/no Outsider/);
  const fang = bagCountGuide(SECTS_AND_VIOLETS, 9, ['fanggu'], sentinel, bagCounts(['fanggu']), {
    sentinel: 1,
  })!;
  expect(fang.changes.map((c) => c.delta)).toEqual([1, 1]);
  expect(fang.expected?.outsider).toBe(4);
});

it('keeps both effects when the Godfather and Sentinel cancel and explains a conflict', () => {
  const picks = { godfather: 1, sentinel: -1 } as const;
  const guide = bagCountGuide(
    BAD_MOON_RISING,
    8,
    ['godfather'],
    sentinel,
    bagCounts(['godfather']),
    picks,
  )!;
  expect(guide.changes.map((c) => c.delta)).toEqual([1, -1]);
  expect(guide.expected).toEqual(guide.base);
  expect(guide.changes[0]?.options?.find((o) => o.delta === -1)?.reason).toContain('Sentinel');
  const result = randomBag(BAD_MOON_RISING, 8, {
    outsiderChoices: picks,
    storytellerCharacters: sentinel,
    random: () => 0.1,
  });
  if ('problem' in result) throw new Error(result.problem);
  expect(result.bag.characterIds).toContain('godfather');
  expect(bagCounts(result.bag.characterIds)).toEqual(guide.base);
});

it.each([-1, 0, 1] as const)(
  'keeps a Sentinel choice of %i through Random, a prepared bag and replay',
  (delta) => {
    const picks = { sentinel: delta };
    const result = randomReadyBag(TROUBLE_BREWING, 8, {
      keep: ['baron'],
      outsiderChoices: picks,
      storytellerCharacters: sentinel,
      random: () => 0.4,
    });
    if ('problem' in result) throw new Error(result.problem);
    expect(bagCounts(result.bag.characterIds).outsider).toBe(3 + delta);
    const contents = {
      ...result.bag,
      ...result.extras,
      playerCount: 8,
      storytellerCharacters: sentinel,
    };
    expect(preparedBagProblem(TROUBLE_BREWING, contents)).toBeNull();
    const start = buildGame(Array.from({ length: 8 }, (_, i): SeatSpec => ['P' + i, '']));
    const events = preparedBagEvents(
      start,
      { ...contents, id: 'test', preparedBy: 'me' },
      { preparedByName: 'Me' },
    );
    const state = apply(start, ...events.map((e) => gameEventSchema.parse(e)));
    expect(state.bag?.outsiderChoices).toEqual(picks);
    expect(validateBag(state, TROUBLE_BREWING)).toEqual([]);
    const changed = apply(
      state,
      { type: 'CharactersHandedOut' },
      gameEventSchema.parse({
        type: 'BagOutsidersSet',
        choices: { sentinel: delta === 0 ? 1 : 0 },
      }),
    );
    expect(changed.handedOut).toBe(true);
    expect(changed.players).toEqual(state.players);
    expect(validateBag(changed, TROUBLE_BREWING).length).toBeGreaterThan(0);
    const removed = apply(changed, {
      type: 'StorytellerCharacterRemoved',
      characterId: 'sentinel',
    });
    expect(removed.bag?.outsiderChoices?.sentinel).toBeUndefined();
  },
);
