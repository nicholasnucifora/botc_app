import { it, expect } from 'vitest';
import { parseScript, TROUBLE_BREWING } from '../../data/scripts';
import {
  customScriptSchema,
  editions,
  playableIds,
  readHandout,
  scriptFile,
  sheetFragment,
} from '../../data/scripts/custom';
import { seeded } from '../testing/randomGame';
import { preparedBagProblem, randomReadyBag } from './preparedBags';
import { sheetSizes, sizeLabel } from './sheets';

const sheet = {
  id: 'custom-' + 'c'.repeat(32),
  name: 'Ravens & Violets',
  characterIds: [...TROUBLE_BREWING.characterIds, 'flowergirl', 'sage', 'gambler', 'zombuul'],
};
const small = {
  ...sheet,
  characterIds: ['empath', 'gambler', 'sage', 'drunk', 'saint', 'poisoner', 'imp'],
};

it('uses real bag splits and leaves room for a Drunk token and bluffs', () => {
  for (const s of editions) expect(sizeLabel(sheetSizes(s))).toBe('5–15');
  expect(sizeLabel([5, 6, 8, 10, 11, 12])).toBe('5–6, 8, 10–12');
  expect(sheetSizes(small)).toEqual([5, 6]);
  expect(
    sheetSizes({ ...small, characterIds: small.characterIds.filter((i) => i !== 'saint') }),
  ).toEqual([5]);
  expect(
    sheetSizes({ ...small, characterIds: ['sage', 'saint', 'recluse', 'baron', 'imp'] }),
  ).toEqual([5]);
});
it('never deals the Drunk without a spare token, even if random always picks the Drunk', () => {
  const bag = randomReadyBag(small, 6, { random: () => 0.99 });
  expect(bag).toMatchObject({ bag: { characterIds: expect.arrayContaining(['saint']) } });
  expect(randomReadyBag(small, 6, { keep: ['drunk'] })).toHaveProperty('problem');
});
it('can find the one possible evil team when random repeatedly misses it', () => {
  const restricted = {
    ...sheet,
    characterIds: ['sage', 'saint', 'recluse', 'poisoner', 'baron', 'imp'],
  };
  expect(randomReadyBag(restricted, 5, { random: () => 0.99 })).toHaveProperty('bag');
});
it('can fill every advertised standard size, including thin sheets with exactly three spare good characters', () => {
  const thin = {
    ...sheet,
    characterIds: [
      'gambler',
      'monk',
      'sage',
      'artist',
      'empath',
      'chef',
      'saint',
      'drunk',
      'godfather',
      'baron',
      'fanggu',
      'imp',
    ],
  };
  for (const s of [sheet, small, thin, { ...sheet, characterIds: playableIds }]) {
    for (const n of sheetSizes(s)) {
      for (let i = 0; i < 12; i++) {
        const r = randomReadyBag(s, n, { random: seeded(i) });
        if ('problem' in r) throw Error(r.problem);
        expect(
          preparedBagProblem(s, {
            ...r.bag,
            ...r.extras,
            playerCount: n,
            storytellerCharacters: [],
          }),
        ).toBeNull();
      }
    }
  }
});
it('exports only title and supported unique roles, even with extra private fields on the input', () => {
  const privateData = { ...sheet, bag: ['imp'], host: 'secret', archived: true };
  expect(parseScript(sheet.id, JSON.parse(scriptFile(privateData)))).toEqual(sheet);
  expect(readHandout(sheetFragment(privateData))).toEqual({ ...sheet, id: 'handout' });
  expect(readHandout('#%ZZ')).toBeUndefined();
  expect(readHandout(sheetFragment({ ...sheet, characterIds: playableIds }))?.characterIds).toEqual(
    playableIds,
  );
  for (const extra of ['imp', 'artist2', 'butcher', 'angel', 'tor']) {
    const invalid = { ...sheet, characterIds: [...sheet.characterIds, extra] };
    expect(customScriptSchema.safeParse(invalid).success).toBe(false);
    expect(readHandout(sheetFragment(invalid))).toBeUndefined();
  }
});
