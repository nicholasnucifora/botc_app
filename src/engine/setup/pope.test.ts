import { it, expect } from 'vitest';
import { getScript, TROUBLE_BREWING as tb } from '../../data/scripts';
import { apply, buildGame, type SeatSpec } from '../testing/builders';
import { infoKeyFor } from '../characters/tb/oneOfTwo';
import { evilInfoCard } from '../night/brief';
import { adjustCopies } from './pope';
import { buildNightPlan, currentStep } from '../night/plan';
import { stepCharacterId } from '../selectors/players';
import { bagEvents, validateBag } from './bag';
import { validateSetup } from './validate';
import { bagCountGuide, bagCounts } from './counts';
import { preparedBagEvents, preparedBagProblem, randomReadyBag } from './preparedBags';

const pope = ['pope'];
const librarian = ['imp', 'poisoner', 'chef', 'empath', 'monk', 'librarian', 'librarian'];
const bag = {
  characterIds: librarian,
  playerCount: 7,
  storytellerCharacters: pope,
  drunkBelieves: null,
  redHerring: null,
  bluffs: ['librarian', 'mayor', 'soldier'],
};
const empty = (n: number) =>
  buildGame(Array.from({ length: n }, (_, i): SeatSpec => ['P' + i, '']));
const deal = () =>
  apply(
    empty(7),
    ...preparedBagEvents(
      empty(7),
      { ...bag, id: 'saved', preparedBy: null },
      { preparedByName: 'Alex' },
    ),
  );

it('loads a prepared Pope bag and keeps both Librarians and their bluff when editing', () => {
  expect(preparedBagProblem(tb, bag)).toBeNull();
  const ready = deal();
  expect(ready.bluffs).toEqual(bag.bluffs);
  expect(validateSetup(ready, tb).filter((i) => i.severity === 'error')).toEqual([]);
  const change = {
    ...ready.bag!,
    characterIds: librarian.map((id) => (id === 'chef' ? 'virgin' : id)),
  };
  const edited = apply(ready, ...bagEvents(ready, change));
  expect(edited.bluffs).toEqual(bag.bluffs);
  const held = Object.values(edited.players).filter((p) => p.characterId === 'librarian');
  expect(held).toHaveLength(2);
  const less = apply(
    edited,
    ...bagEvents(edited, { ...change, characterIds: change.characterIds.slice(0, -1) }),
  );
  expect(Object.values(less.players).filter((p) => p.characterId === 'librarian')).toHaveLength(1);
  expect(less.bluffs).toEqual(['mayor', 'soldier']);
  expect(validateBag(edited, tb)).toHaveLength(0);
});
it('gives two Librarians distinct turns and clues', () => {
  const game = apply(deal(), { type: 'NightStarted', night: 1 });
  const steps = buildNightPlan(game, tb, 1).filter((s) => s.characterId === 'librarian');
  expect(steps).toHaveLength(2);
  expect(new Set(steps.map((s) => s.id)).size).toBe(2);
  const people = steps.map((s) => game.players[s.actorIds[0]!]!);
  const keys = people.map((p) => infoKeyFor(p, 'librarian'));
  expect(new Set(keys).size).toBe(2);
  expect(steps.map((s) => stepCharacterId(s.id))).toEqual(['librarian', 'librarian']);
  const afterFirst = apply(
    game,
    { type: 'StartingInfoSet', characterId: 'librarian', shownCharacterId: null, playerIds: [] },
    { type: 'NightStepCompleted', night: 1, stepId: steps[0]!.id, result: { kind: 'done' } },
  );
  expect(currentStep(afterFirst, steps, 1)).toEqual(steps[1]);
  expect(afterFirst.startingInfo[keys[1]!]).toBeUndefined();
  const both = apply(afterFirst, {
    type: 'StartingInfoSet',
    characterId: 'librarian',
    playerId: people[1]!.id,
    shownCharacterId: 'butler',
    playerIds: ['p1', 'p2'],
  });
  expect(both.startingInfo[keys[0]!]!.shownCharacterId).toBeNull();
  expect(both.startingInfo[keys[1]!]!.shownCharacterId).toBe('butler');
});
it('requires a repeated good role and only permits bluffs that are absent or repeated', () => {
  expect(
    preparedBagProblem(tb, {
      ...bag,
      characterIds: [...librarian.slice(0, -1), 'virgin'],
      bluffs: ['mayor', 'soldier', 'butler'],
    }),
  ).toMatch(/Pope/);
  expect(preparedBagProblem(tb, { ...bag, bluffs: ['chef', 'mayor', 'soldier'] })).toMatch(
    /bluff/i,
  );
  expect(preparedBagProblem(tb, { ...bag, storytellerCharacters: [] })).toMatch(/only once/);
  expect(
    preparedBagProblem(tb, { ...bag, characterIds: [...librarian.slice(0, -1), 'poisoner'] }),
  ).toMatch(/only once/);
  expect(
    preparedBagProblem(tb, { ...bag, characterIds: [...librarian.slice(0, -1), 'imp'] }),
  ).toMatch(/only once/);
});
it('uses a Townsfolk slot per extra Outsider and applies the Baron first', () => {
  const ids = ['imp', 'baron', 'chef', 'butler', 'butler', 'butler', 'saint'];
  const outsider = { ...bag, characterIds: ids, bluffs: ['butler', 'mayor', 'soldier'] };
  expect(preparedBagProblem(tb, outsider)).toBeNull();
  expect(bagCountGuide(tb, 7, ids, pope, bagCounts(ids))?.expected).toMatchObject({
    townsfolk: 1,
    outsider: 4,
  });
  expect(
    preparedBagProblem(tb, {
      ...outsider,
      characterIds: ids.map((id) => (id === 'baron' ? 'spy' : id)),
    }),
  ).not.toBeNull();
});
it('permits three different repeated bluffs and keeps their status private', () => {
  const contents = {
    ...bag,
    playerCount: 8,
    characterIds: ['imp', 'poisoner', 'chef', 'chef', 'librarian', 'librarian', 'saint', 'saint'],
    bluffs: ['chef', 'librarian', 'saint'],
  };
  expect(preparedBagProblem(tb, contents)).toBeNull();
  const seats = empty(8);
  const game = apply(
    seats,
    ...preparedBagEvents(
      seats,
      { ...contents, id: 'bag', preparedBy: null },
      { preparedByName: 'Jo' },
    ),
    { type: 'NightStarted', night: 1 },
  );
  const step = buildNightPlan(game, tb, 1).find((s) => s.kind === 'demoninfo')!;
  expect(evilInfoCard(game, step)).toEqual({
    minions: expect.any(Array),
    bluffs: contents.bluffs,
    pope: true,
  });
});

it('keeps a Drunk who thinks they are a third Librarian separate and clears an illegal cover', () => {
  const seats = empty(8);
  const contents = {
    ...bag,
    playerCount: 8,
    characterIds: [...librarian, 'drunk'],
    drunkBelieves: 'librarian',
  };
  expect(preparedBagProblem(tb, contents)).toBeNull();
  expect(preparedBagProblem(tb, { ...contents, drunkBelieves: 'chef' })).toMatch(/Drunk/);
  const ready = apply(
    seats,
    ...preparedBagEvents(
      seats,
      { ...contents, id: 'bag', preparedBy: null },
      { preparedByName: 'Jo' },
    ),
  );
  expect(validateSetup(ready, tb).filter((i) => i.severity === 'error')).toEqual([]);
  const game = apply(ready, { type: 'NightStarted', night: 1 });
  expect(buildNightPlan(game, tb, 1).filter((s) => s.characterId === 'librarian')).toHaveLength(3);
  const edited = apply(
    ready,
    ...bagEvents(ready, {
      ...ready.bag!,
      characterIds: [...librarian.slice(0, -1), 'drunk', 'virgin'],
      drunkBelieves: null,
    }),
  );
  expect(
    Object.values(edited.players).find((p) => p.characterId === 'drunk')?.believedCharacterId,
  ).toBeNull();
});

it('keeps the Sentinel choices visible when an Outsider has no original slot', () => {
  const ids = ['imp', 'poisoner', 'empath', 'chef', 'librarian', 'saint', 'saint'];
  const guide = (sentinel: 0 | 1) =>
    bagCountGuide(tb, 7, ids, ['pope', 'sentinel'], bagCounts(ids), { sentinel });
  expect(guide(0)?.problem).toMatch(/original Outsider/);
  expect(guide(0)?.changes.find((c) => c.id === 'sentinel')?.options).toContainEqual({
    delta: 1,
    reason: null,
  });
  expect(guide(1)?.expected).toMatchObject({ townsfolk: 3, outsider: 2 });
  expect(
    preparedBagProblem(tb, { ...bag, characterIds: ids, bluffs: ['saint', 'soldier', 'mayor'] }),
  ).toMatch(/original Outsider/);
});

it('pins the full quantity when adjusting a random token and removes one at a time', () => {
  const plus = adjustCopies(['chef', 'empath'], ['empath'], 'chef', 1);
  expect(plus.pinned).toEqual(['empath', 'chef', 'chef']);
  const minus = adjustCopies(plus.characterIds, plus.pinned, 'chef', -1);
  expect(minus.characterIds).toEqual(['chef', 'empath']);
  expect(minus.pinned).toEqual(['empath', 'chef']);
});

it('retains hand-picked copies and a matching bluff on random fill', () => {
  const result = randomReadyBag(tb, 7, {
    keep: ['librarian', 'librarian', 'librarian', 'poisoner'],
    storytellerCharacters: pope,
    now: { redHerring: null, bluffs: ['librarian'] },
  });
  if ('problem' in result) throw Error(result.problem);
  expect(result.bag.characterIds.filter((id) => id === 'librarian')).toHaveLength(3);
  expect(result.extras.bluffs).toContain('librarian');
});
it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'random Pope bags always include a copy on %s',
  (id) => {
    const script = getScript(id);
    for (let n = 5; n <= 15; n++) {
      const random = randomReadyBag(script, n, { storytellerCharacters: pope });
      if ('problem' in random) throw Error(random.problem);
      const contents = {
        ...random.bag,
        ...random.extras,
        playerCount: n,
        storytellerCharacters: pope,
      };
      expect(new Set(contents.characterIds).size).toBeLessThan(n);
      expect(preparedBagProblem(script, contents)).toBeNull();
    }
  },
);
