import { expect, it } from 'vitest';
import {
  TROUBLE_BREWING as tb,
  BAD_MOON_RISING as bmr,
  SECTS_AND_VIOLETS as snv,
} from '../../../data/scripts';
import { buildGame, apply, until, type SeatSpec } from '../../testing/builders';
import { stepNotices } from '../../night/brief';
import { noteText } from '../../day/note';
import { openingAnnouncements } from '../../setup/announcements';
import { validateSetup } from '../../setup/validate';
import { preparedBagEvents, preparedBagProblem } from '../../setup/preparedBags';
import { buildNightPlan, currentStep } from '../../night/plan';
import { executePlayer, killPlayer, savedBy } from '../../resolution/kill';
import { resolveDemonKill } from '../../resolution/demonKill';
const add = { type: 'StorytellerCharacterAdded', characterId: 'stormcatcher' } as const;
const name = (characterId: string) => ({ type: 'StormCatcherNamed', characterId }) as const;
const seats: SeatSpec[] = [
  ['Ann', 'imp'],
  ['Bob', 'poisoner'],
  ['Carol', 'empath'],
  ['Dan', 'monk'],
  ['Ella', 'chef'],
];
const setup = (id = 'empath') => buildGame(seats, [add, name(id)]);
const first = { type: 'NightStarted', night: 1 } as const;
const id = () => 'reminder';
const bag = {
  characterIds: seats.map((s) => s[1]),
  playerCount: 5,
  storytellerCharacters: ['stormcatcher'],
  bluffs: [],
  drunkBelieves: null,
  redHerring: null,
};
it('requires a public good character in both builders without forcing it into the deal', () => {
  expect(preparedBagProblem(tb, bag)).toMatch(/Storm Catcher/);
  expect(
    validateSetup(buildGame(seats, [add]), tb).some(
      (i) => i.topic === 'stormcatcher' && i.severity === 'error',
    ),
  ).toBe(true);
  for (const role of ['imp', 'poisoner', 'sage', 'angel', 'judge', 'missing']) {
    expect(preparedBagProblem(tb, { ...bag, stormCatcher: role })).toMatch(/Storm Catcher/);
    expect(() => setup(role)).toThrow();
  }
  expect(preparedBagProblem(tb, { ...bag, stormCatcher: 'saint' })).toBeNull();
  const base = buildGame(seats);
  const ready = apply(
    base,
    ...preparedBagEvents(
      base,
      { ...bag, id: 'saved', preparedBy: null, stormCatcher: 'saint' },
      { preparedByName: 'Alex' },
    ),
  );
  expect(ready.stormCatcher).toBe('saint');
  expect(
    apply(ready, { type: 'StorytellerCharacterRemoved', characterId: 'stormcatcher' }).stormCatcher,
  ).toBeNull();
  expect(() => apply(apply(ready, first), name('monk'))).toThrow();
});
it('carries a Bootlegger choice and never leaks it into another bag or old game', () => {
  const extra = {
    ...bag,
    id: 'extra',
    preparedBy: null,
    storytellerCharacters: ['bootlegger', 'stormcatcher'],
    bootlegger: { characterIds: ['sage'], rules: [] },
    stormCatcher: 'sage',
  };
  expect(preparedBagProblem(tb, extra)).toBeNull();
  const base = buildGame(seats);
  const ready = apply(base, ...preparedBagEvents(base, extra, { preparedByName: 'Alex' }));
  expect(ready.stormCatcher).toBe('sage');
  const old = apply(
    ready,
    ...preparedBagEvents(
      ready,
      { ...bag, id: 'legacy', preparedBy: null },
      { preparedByName: 'Alex', replacing: extra },
    ),
  );
  expect(old.stormCatcher).toBeNull();
  const replacement = apply(
    setup(),
    ...preparedBagEvents(
      setup(),
      { ...bag, id: 'older', preparedBy: null },
      { preparedByName: 'Alex', replacing: bag },
    ),
  );
  expect(replacement.stormCatcher).toBeNull();
  const started = apply(
    old,
    first,
    { type: 'NightStepCompleted', stepId: 'stormcatcher', night: 1, result: { kind: 'done' } },
    name('chef'),
  );
  expect(buildNightPlan(started, tb, 1).some((s) => s.storm)).toBe(false);
  expect(savedBy(started, 'ella', 'demon')).toBe('stormcatcher');
});
it('announces the same public words whether the Empath is present or absent', () => {
  const present = setup(),
    absent = buildGame(
      [
        ['Tim', 'drunk', 'empath'],
        ['Jo', 'imp'],
      ],
      [add, name('empath')],
    );
  const read = (s: typeof present) => noteText(openingAnnouncements(s, tb)[0]!.words, s);
  expect(read(present)).toMatch(/Empath/);
  expect(read(present)).toBe(read(absent));
  expect(read(present)).not.toMatch(/Carol|Tim/);
  const card = buildNightPlan(apply(absent, first), tb, 1).find(
    (s) => s.characterId === 'stormcatcher',
  );
  expect(card?.storm).toEqual({ characterId: 'empath', holderIds: [] });
  expect(savedBy(absent, 'tim', 'demon')).toBeNull();
});
it('separates every evil recipient even with Tor and Travellers, then stops after night one', () => {
  const state = buildGame(
    [...seats, ['Flo', 'gunslinger', 'evil'], ['Greg', 'judge', 'good']],
    [add, name('empath'), { ...add, characterId: 'tor' }, first],
  );
  const steps = buildNightPlan(state, tb, 1).filter((s) => s.characterId === 'stormcatcher');
  expect(steps.map((s) => s.actorIds)).toEqual([['ann'], ['bob'], ['flo']]);
  expect(steps.every((s) => s.storm?.holderIds.join() === 'carol')).toBe(true);
  const after = apply(state, {
    type: 'NightStepCompleted',
    night: 1,
    stepId: steps[0]!.id,
    result: { kind: 'done' },
  });
  expect(currentStep(after, steps, 1)?.actorIds).toEqual(['bob']);
  expect(buildNightPlan(after, tb, 2).some((s) => s.characterId === 'stormcatcher')).toBe(false);
});
it('protects every genuine copy even poisoned, then follows character changes', () => {
  const state = buildGame(
    [...seats, ['Fay', 'empath']],
    [
      add,
      name('empath'),
      { ...add, characterId: 'pope' },
      first,
      {
        type: 'ReminderAdded',
        playerId: 'carol',
        reminderId: 'r',
        sourceCharacterId: 'poisoner',
        sourcePlayerId: 'bob',
        label: 'Poisoned',
        expires: 'dusk',
      },
    ],
  );
  expect(buildNightPlan(state, tb, 1).find((s) => s.storm)?.storm?.holderIds).toEqual([
    'carol',
    'fay',
  ]);
  for (const cause of [
    'demon',
    'other',
    'witch',
    'slayer',
    'doomsayer',
    'gnome',
    'gunslinger',
    'gangster',
    'hellslibrarian',
  ] as const) {
    expect(killPlayer(state, 'carol', cause, {}, id)).toMatchObject({
      died: false,
      events: [{ type: 'StormCatcherSaved', playerId: 'carol' }],
    });
  }
  expect(savedBy(state, 'fay', 'demon')).toBe('stormcatcher');
  const change = apply(
    state,
    { type: 'CharacterChanged', playerId: 'carol', characterId: 'monk', cause: 'barber' },
    { type: 'CharacterChanged', playerId: 'dan', characterId: 'empath', cause: 'barber' },
  );
  expect(savedBy(change, 'carol', 'other')).toBeNull();
  expect(savedBy(change, 'dan', 'other')).toBe('stormcatcher');
  expect(executePlayer(apply(state, { type: 'DawnReached', night: 1 }), 'carol', {}, id).died).toBe(
    true,
  );
});
it('prevents a Mayor bounce and a Fang Gu jump without spending either death', () => {
  const mayor = buildGame(
    [
      ['Ann', 'imp'],
      ['Ben', 'mayor'],
    ],
    [add, name('mayor'), ...until({ kind: 'night', night: 2 })],
  );
  const fang = buildGame(
    [
      ['Ann', 'fanggu'],
      ['Ben', 'sweetheart'],
    ],
    [add, name('sweetheart'), ...until({ kind: 'night', night: 2 })],
    snv.id,
  );
  const step = buildNightPlan(fang, snv, 2).find((s) => s.characterId === 'fanggu')!;
  expect(
    stepNotices(fang, step, 2, id)
      .map((n) => n.text)
      .join(' '),
  ).not.toMatch(/one of these Outsiders/);
  for (const state of [mayor, fang]) {
    const result = resolveDemonKill(state, 'ann', 'ben', {}, id);
    expect(result.events).toEqual([{ type: 'StormCatcherSaved', playerId: 'ben' }]);
    expect(result.decisions).toEqual([]);
    expect(result.lines[0]?.text).toMatch(/Storm Catcher/);
  }
});
it('protects the Fool without spending their own safety and asks about the Assassin conflict', () => {
  const game = buildGame(
    [
      ['An', 'assassin'],
      ['Bo', 'fool'],
      ['Cal', 'po'],
    ],
    [add, name('fool'), first],
    bmr.id,
  );
  expect(killPlayer(game, 'bo', 'demon', {}, id).events).toEqual([
    { type: 'StormCatcherSaved', playerId: 'bo' },
  ]);
  expect(executePlayer(game, 'bo', {}, id).died).toBe(false);
  expect(killPlayer(game, 'bo', 'assassin', {}, id).decisions[0]?.question).toMatch(
    /Storm Catcher/,
  );
  expect(killPlayer(game, 'bo', 'assassin', { storm: 'save' }, id).died).toBe(false);
  expect(killPlayer(game, 'bo', 'assassin', { storm: 'kill' }, id).died).toBe(true);
});
