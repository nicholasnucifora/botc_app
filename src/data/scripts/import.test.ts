import { expect, it } from 'vitest';
import { sheetSizes } from '../../engine/setup/sheets';
import { getCharacter } from '../characters';
import {
  customScriptSchema,
  editions,
  librarySheetSchema,
  readHandout,
  scriptFile,
  sheetFragment,
  unsupportedIds,
} from './custom';
import { importScript, fileLimit } from './import';

const id = 'custom-' + 'a'.repeat(32);
const plain = [
  { id: '_meta', name: 'test', author: 'script' },
  'chef',
  'investigator',
  'washerwoman',
  'clockmaker',
  'grandmother',
  'librarian',
  'snakecharmer',
  'mathematician',
  'dreamer',
  'fortuneteller',
  'lunatic',
  'tinker',
  'recluse',
  'klutz',
  'mutant',
  'poisoner',
  'witch',
  'cerenovus',
  'assassin',
  'eviltwin',
  'imp',
  'shabaloth',
  'vortox',
  'fanggu',
];
const objects = [
  { id: '_meta', name: 'Sea of Blood', author: 'McBitch' },
  { id: 'investigator' },
  { id: 'clockmaker' },
  { id: 'grandmother' },
  { id: 'philosopher' },
  { id: 'alchemist' },
  { id: 'professor' },
  { id: 'oracle' },
  { id: 'empath' },
  { id: 'snakecharmer' },
  { id: 'monk' },
  { id: 'savant' },
  { id: 'ravenkeeper' },
  { id: 'sage' },
  { id: 'slayer' },
  { id: 'tealady' },
  { id: 'poppygrower' },
  { id: 'lunatic' },
  { id: 'drunk' },
  { id: 'tinker' },
  { id: 'klutz' },
  { id: 'mutant' },
  { id: 'heretic' },
  { id: 'devilsadvocate' },
  { id: 'spy' },
  { id: 'eviltwin' },
  { id: 'goblin' },
  { id: 'pukka' },
  { id: 'zombuul' },
  { id: 'vigormortis' },
  { id: 'fanggu' },
  { id: 'lleech' },
];

it('imports the Script Tool list in order and exports the same public data', () => {
  const script = { id, ...importScript(JSON.stringify(plain)) };
  expect(customScriptSchema.parse(script)).toEqual(script);
  expect(sheetSizes(script)).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  expect(JSON.parse(scriptFile(script))).toEqual(plain);
  expect(readHandout(sheetFragment(script))).toEqual({ ...script, id: 'handout' });
  expect(
    readHandout(sheetFragment({ id, name: 'Old link', characterIds: script.characterIds })),
  ).toEqual({ id: 'handout', name: 'Old link', characterIds: script.characterIds });
});

it('retains an unavailable community sheet for the library only, with every missing ID', () => {
  const draft = importScript(JSON.stringify(objects));
  const stored = librarySheetSchema.parse({ id, ...draft, imported: true });
  expect(stored.characterIds).toEqual(objects.slice(1).map((c) => c.id));
  expect(unsupportedIds(stored).map((c) => getCharacter(c).name)).toEqual([
    'Alchemist',
    'Poppy Grower',
    'Heretic',
    'Goblin',
    'Lleech',
  ]);
  expect(customScriptSchema.safeParse(stored).success).toBe(false);
  expect(readHandout(sheetFragment(stored))).toBeUndefined();
  expect(importScript(scriptFile(stored))).toEqual(draft);
  const edited = {
    ...stored,
    characterIds: stored.characterIds.filter((c) => !unsupportedIds(stored).includes(c)),
  };
  expect(customScriptSchema.safeParse(edited).success).toBe(true);
  expect(sheetSizes(edited).length).toBeGreaterThan(0);
});

it('supports every base character in both formats, including legacy IDs', () => {
  for (const edition of editions) {
    const entries = edition.characterIds.map((id, i) => (i % 2 ? id : { id }));
    expect(importScript(JSON.stringify(entries)).characterIds).toEqual(edition.characterIds);
  }
  expect(
    importScript('\uFEFF[{"id":"\\_meta","name":"Hi"}, "devils_advocate",{"id":"Snake-Charmer"}]'),
  ).toEqual({ name: 'Hi', author: '', characterIds: ['devilsadvocate', 'snakecharmer'] });
});
it('keeps unknown IDs, ignoring external artwork, instructions and game details', () => {
  const draft = importScript(
    JSON.stringify([
      { id: '_meta', name: 'A', firstNight: ['secret'], host: 'secret' },
      { id: 'new-1', image: 'https://example.org', ability: 'secret' },
      'baron',
    ]),
  );
  expect(draft).toEqual({ name: 'A', author: '', characterIds: ['new-1', 'baron'] });
  expect(unsupportedIds(draft)).toEqual(['new-1']);
  expect(
    librarySheetSchema.safeParse({ id, name: 'A', characterIds: draft.characterIds }).success,
  ).toBe(false);
  expect(
    librarySheetSchema.safeParse({
      id,
      name: 'A',
      imported: true,
      characterIds: draft.characterIds,
    }).success,
  ).toBe(true);
});
it('rejects malformed or ambiguous imports before replacing a draft', () => {
  for (const invalid of [
    '',
    '[',
    '{}',
    '[]',
    '[null]',
    '[{"id":"_meta"}]',
    '[{"id":"_meta","name":1},"imp"]',
    '["imp",{"id":"_meta"},{"id":"_meta"}]',
    '["chef","Chef"]',
    '["imp",{"id":"<script>"}]',
    '["chef",{}]',
    '["_meta"]',
    ' '.repeat(fileLimit + 1),
    JSON.stringify(Array.from({ length: 201 }, (_, i) => 'role' + i)),
  ])
    expect(() => importScript(invalid)).toThrow();
  expect(() => importScript('https://www.botcscripts.com/')).toThrow('copy the script JSON');
});
