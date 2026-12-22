import { expect, it } from 'vitest';
import { TROUBLE_BREWING as tb } from '../../data/scripts';
import { tracksNominations } from '../day/nominations';
import { gameEventSchema, type GameEvent } from '../model/events';
import { buildNightPlan } from '../night/plan';
import { apply, buildGame, until } from '../testing/builders';
import {
  gameScript,
  playerSupplement,
  requiredExtras,
  supplementChoices,
  validSupplement,
} from './bootlegger';
import { hasBlockingIssues, validateSetup } from './validate';
import {
  preparedBagEvents,
  emptyBagEvents,
  bluffChoices,
  randomReadyBag,
  preparedBagProblem,
} from './preparedBags';
import { openingAnnouncements } from './announcements';

const changes = { characterIds: ['sage'], rules: ['Keep nominations to one minute.'] };
const prepared = {
  playerCount: 5,
  characterIds: ['sage', 'monk', 'soldier', 'poisoner', 'imp'],
  bluffs: [],
  redHerring: null,
  drunkBelieves: null,
  storytellerCharacters: ['bootlegger'],
  bootlegger: changes,
};
const enabled: GameEvent[] = [
  { type: 'StorytellerCharacterAdded', characterId: 'bootlegger' },
  { type: 'BootleggerSet', choices: changes },
];

it('supports an optional Sage on Trouble Brewing without changing the original script', () => {
  expect(preparedBagProblem(tb, prepared)).toBeNull();
  expect(
    preparedBagProblem(tb, {
      ...prepared,
      characterIds: ['chef', ...prepared.characterIds.slice(1)],
    }),
  ).toBeNull();
  expect(tb.characterIds).not.toContain('sage');
});
it('reads out the extra rules and abilities independently of the bag', () => {
  const state = buildGame([], enabled);
  const notices = openingAnnouncements(state, tb);
  const rules = notices.find((a) => a.character.id === 'bootlegger')?.rules;
  expect(rules).toContain(changes.rules[0]);
  expect(rules?.join(' ')).toMatch(/Sage/);
  expect(notices.find((a) => a.character.id === 'djinn')?.rules?.join(' ')).toMatch(/Sage/);
});
it('gives the table the same handout whether Sage is a bluff or an actual night wake', () => {
  const game = (first: string) =>
    buildGame(
      [
        ['Ann', first],
        ['Ben', 'monk'],
        ['Cam', 'soldier'],
        ['Dee', 'poisoner'],
        ['Eva', 'imp'],
      ],
      enabled,
    );
  const withSage = game('sage');
  const withoutSage = game('chef');
  expect(hasBlockingIssues(validateSetup(withSage, tb))).toBe(false);
  expect(openingAnnouncements(withSage, tb)).toEqual(openingAnnouncements(withoutSage, tb));
  expect(gameScript(withSage).id).toBe(tb.id);
  const publicText = playerSupplement(gameScript(withSage), changes);
  expect(publicText).toBe(playerSupplement(gameScript(withoutSage), changes));
  expect(publicText).toMatch(/Sage.*Demon/);
  expect(publicText).toContain('Recluse');
  expect(publicText).toContain(changes.rules[0]);
  expect(publicText).not.toMatch(/Ann|poisoner|soldier|monk/i);
  expect(bluffChoices(gameScript(withoutSage), ['chef'])).toContain('sage');
  expect(bluffChoices(gameScript(withSage), ['sage'])).not.toContain('sage');
  for (const state of [withSage, withoutSage]) {
    const night = apply(state, ...until({ kind: 'night', night: 2 }), {
      type: 'PlayerDied',
      playerId: 'ann',
      cause: 'demon',
    });
    expect(buildNightPlan(night, gameScript(night), 2).some((s) => s.id === 'sage')).toBe(
      state === withSage,
    );
  }
});

it('carries a prepared sheet through setup, keeps a picked Sage on Random and drops the sheet when changing bags', () => {
  const initial = buildGame([]);
  const bag = { ...prepared, id: 'one', preparedBy: 'st' };
  const loaded = apply(initial, ...preparedBagEvents(initial, bag, { preparedByName: 'Kelly' }));
  expect(loaded.bootlegger).toEqual(changes);
  const random = randomReadyBag(gameScript(loaded), 5, { keep: ['sage'] });
  expect('bag' in random && random.bag.characterIds.includes('sage')).toBe(true);
  const emptied = apply(loaded, ...emptyBagEvents(loaded, bag));
  expect(emptied.bootlegger).toBeNull();
  expect(gameScript(emptied)).toBe(tb);
  const next = {
    ...bag,
    id: 'two',
    characterIds: ['chef', ...bag.characterIds.slice(1)],
    bootlegger: { characterIds: [], rules: ['Another rule.'] },
  };
  const replaced = apply(
    loaded,
    ...preparedBagEvents(loaded, next, { preparedByName: 'Kelly', replacing: bag }),
  );
  expect(replaced.bootlegger).toEqual(next.bootlegger);
  expect(gameScript(replaced)).toBe(tb);
});

it('uses the public sheet for nomination tracking and protects extras used by a bag, Drunk or bluff', () => {
  const extra = { characterIds: ['flowergirl', 'sage', 'dreamer', 'clockmaker'], rules: [] };
  const state = buildGame([], [enabled[0]!, { type: 'BootleggerSet', choices: extra }]);
  expect(tracksNominations(state)).toBe(true);
  expect(requiredExtras(extra, ['sage'], 'dreamer', ['flowergirl'])).toEqual([
    'flowergirl',
    'sage',
    'dreamer',
  ]);
  expect(
    tracksNominations(
      apply(state, { type: 'StorytellerCharacterRemoved', characterId: 'bootlegger' }),
    ),
  ).toBe(false);
});

it('rejects invalid, unavailable or duplicate choices and editing after setup', () => {
  expect(supplementChoices(tb.id)).not.toContain('imp');
  expect(validSupplement('missing', changes)).toBe(false);
  for (const characterIds of [['imp'], ['sage', 'sage'], ['madeup'], ['bootlegger']]) {
    expect(validSupplement(tb.id, { ...changes, characterIds })).toBe(false);
  }
  expect(
    gameEventSchema.safeParse({
      type: 'BootleggerSet',
      choices: { characterIds: [], rules: [' '] },
    }).success,
  ).toBe(false);
  expect(preparedBagProblem(tb, { ...prepared, storytellerCharacters: [] })).not.toBeNull();
  expect(() => buildGame([], enabled.slice(1))).toThrow(/Bootlegger/);
  expect(() =>
    buildGame([], [...enabled, { type: 'NightStarted', night: 1 }, ...enabled.slice(1)]),
  ).toThrow(/Bootlegger/);
});
