import { it, expect } from 'vitest';
import { playableIds } from '../../data/scripts/custom';
import { bagAdvice, type BagReview } from './bagAdvice';
import { TROUBLE_BREWING } from '../../data/scripts';
import { getCharacter } from '../../data/characters';
import { preparedBagProblem } from './preparedBags';
const sheet = {
  id: 'custom-' + 'a'.repeat(32),
  name: 'High stakes',
  characterIds: [...playableIds],
};
function bag(ids: string, changes: Partial<BagReview> = {}): BagReview {
  const characterIds = ids.split(' ');
  return {
    characterIds,
    playerCount: characterIds.length,
    storytellerCharacters: [],
    bluffs: [],
    drunkBelieves: null,
    ...changes,
  };
}
const risky = 'fanggu goon saint poisoner empath monk chef sage';
it('only suggests Spirit of Ivory for actual conversions and stops once enabled', () => {
  const sample = bag(risky);
  expect(bagAdvice(sheet, sample)[0]?.why).toContain('Spirit of Ivory');
  expect(bagAdvice(sheet, { ...sample, storytellerCharacters: ['spiritofivory'] })).toEqual([]);
  expect(bagAdvice(sheet, bag(risky.replace('goon', 'recluse')))).toEqual([]);
  expect(bagAdvice(sheet, bag(risky.replace('saint ', '')))).toEqual([]);
  expect(bagAdvice(sheet, bag(risky, { playerCount: 9 }))).toEqual([]);
  expect(bagAdvice(sheet, bag(risky + ' barista', { playerCount: 8 }))).toEqual(
    bagAdvice(sheet, sample),
  );
});
it('suggests a different bluff without rejecting a valid bag', () => {
  const sample = {
    playerCount: 8,
    characterIds: 'imp poisoner drunk empath monk chef soldier slayer'.split(' '),
    bluffs: ['investigator', 'mayor', 'virgin'],
    drunkBelieves: 'investigator',
    storytellerCharacters: [],
    redHerring: null,
  };
  expect(bagAdvice(TROUBLE_BREWING, sample)[0]?.why).toContain('Investigator');
  expect(preparedBagProblem(TROUBLE_BREWING, sample)).toBeNull();
  expect(
    bagAdvice(TROUBLE_BREWING, { ...sample, bluffs: ['butler', 'saint', 'recluse'] })[0]?.title,
  ).toContain('Outsider');
  expect(bagAdvice(TROUBLE_BREWING, { ...sample, storytellerCharacters: ['tor'] })).toEqual([]);
});
it('only suggests a spare source of information from this sheet', () => {
  const sample = bag('imp spy mayor soldier monk');
  const thin = { ...sheet, characterIds: [...sample.characterIds, 'chef'] };
  expect(bagAdvice(thin, sample)[0]?.roles).toEqual(['chef']);
  expect(bagAdvice({ ...thin, characterIds: [...sample.characterIds] }, sample)).toEqual([]);
  expect(bagAdvice(sheet, bag('imp spy mayor soldier empath'))).toEqual([]);
});
it('distinguishes advice about group size, death count, impaired roles and impossible clues', () => {
  expect(bagAdvice(sheet, bag('shabaloth witch soldier chef empath'))[0]?.title).toContain('Small');
  expect(
    bagAdvice(sheet, bag('shabaloth assassin soldier chef empath sage slayer'))[0]?.title,
  ).toContain('short');
  expect(
    bagAdvice(sheet, bag('nodashii poisoner soldier chef empath sage slayer'))[0]?.title,
  ).toContain('unreliable');
  const empty = {
    ...sheet,
    characterIds: sheet.characterIds.filter((id) => getCharacter(id).team !== 'outsider'),
  };
  expect(bagAdvice(empty, bag('vortox witch soldier chef librarian'))[0]?.title).toContain(
    'Librarian',
  );
});
it('warns when both death clues can be poisoned by the Pukka and suggests only a spare clue on this sheet', () => {
  const ids = 'pukka sage ravenkeeper witch soldier mayor monk';
  const sample = bag(ids);
  const tip = bagAdvice(sheet, sample).find((t) => t.roles.includes('pukka'));
  expect(tip?.why).toContain('Ravenkeeper');
  expect(tip?.why).toContain('Washerwoman');
  const narrow = { ...sheet, characterIds: ids.split(' ') };
  const text = bagAdvice(narrow, sample)[0]?.why;
  expect(text).toContain('Pukka');
  expect(text).not.toContain('Washerwoman');
  expect(
    bagAdvice(sheet, bag(ids.replace('pukka', 'imp'))).some((t) => t.roles.includes('pukka')),
  ).toBe(false);
  expect(bagAdvice(sheet, bag(ids.replace('sage', 'chef')))).toEqual([]);
});
