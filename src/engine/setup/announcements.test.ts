import { expect, it } from 'vitest';
import { CHARACTERS } from '../../data/characters';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../data/scripts';
import { noteText, playersOf } from '../day/note';
import { apply, buildGame } from '../testing/builders';
import { openingAnnouncements } from './announcements';
import { preparedBagEvents } from './preparedBags';

const add = (characterId: string) => ({ type: 'StorytellerCharacterAdded', characterId }) as const;
const extras = CHARACTERS.filter((c) => c.team === 'fabled' || c.team === 'loric');

it.each([TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS])(
  'announces every selected Fabled and Loric once before night one on $name',
  (script) => {
    const game = buildGame([], [], script.id);
    expect(openingAnnouncements(game, script)).toEqual([]);
    const setup = apply(game, ...extras.map((c) => add(c.id)));
    const announcements = openingAnnouncements(setup, script);
    expect(announcements.map((a) => a.character.name)).toEqual(
      extras.filter((c) => c.id !== 'djinn').map((c) => c.name),
    );
    for (const { words } of announcements)
      expect(noteText(words, setup).length).toBeGreaterThan(15);
    const night = apply(setup, { type: 'NightStarted', night: 1 });
    expect(openingAnnouncements(night, script)).toEqual([]);
  },
);

it('uses the current choices after replacing a prepared bag or removing a Fabled', () => {
  const game = buildGame([], [add('buddhist')]);
  const first = {
    id: 'a',
    preparedBy: null,
    playerCount: 5,
    characterIds: ['soldier', 'mayor', 'chef', 'poisoner', 'imp'],
    bluffs: [],
    drunkBelieves: null,
    redHerring: null,
    storytellerCharacters: ['tor', 'deusexfiasco', 'djinn'],
  };
  const setup = apply(game, ...preparedBagEvents(game, first, { preparedByName: '' }));
  expect(setup.storytellerCharacters).not.toContain('djinn');
  const replacement = { ...first, id: 'b', storytellerCharacters: ['bigwig', 'buddhist'] };
  const updated = apply(
    setup,
    ...preparedBagEvents(setup, replacement, { preparedByName: '', replacing: first }),
    { type: 'StorytellerCharacterRemoved', characterId: 'buddhist' },
  );
  expect(openingAnnouncements(updated, TROUBLE_BREWING).map((a) => a.character.id)).toEqual([
    'bigwig',
  ]);
});

it('names only the protected players and never states a secret character or team', () => {
  const setup = buildGame(
    [
      ['Ben', 'imp'],
      ['Anna', 'monk'],
      ['Cara', 'chef'],
    ],
    [
      add('angel'),
      add('stormcatcher'),
      add('zenomancer'),
      { type: 'AngelProtectionSet', playerIds: ['anna', 'ben'] },
    ],
  );
  const lines = openingAnnouncements(setup, TROUBLE_BREWING);
  expect(lines.flatMap((a) => playersOf(a.words))).toEqual(['anna', 'ben']);
  expect(noteText(lines[0]!.words, setup)).toContain('Anna and Ben');
  expect(lines.map((a) => noteText(a.words, setup)).join(' ')).not.toMatch(
    /\b(Imp|Monk|Cara|Chef)\b/i,
  );
});

it('reads all Djinn rules for the public script independently of who drew what', () => {
  const game = buildGame([], [add('djinn')]);
  const script = { ...TROUBLE_BREWING, characterIds: ['alchemist', 'boffin', 'marionette'] };
  const [djinn] = openingAnnouncements(game, script);
  expect(djinn?.rules).toHaveLength(2);
  expect(djinn?.rules?.join(' ')).toContain('Boffin');
  expect(openingAnnouncements(buildGame([]), script)).toEqual([djinn]);
  const otherDeal = buildGame(
    [
      ['Ann', 'alchemist'],
      ['Bob', 'boffin'],
    ],
    [add('djinn')],
  );
  expect(openingAnnouncements(otherDeal, script)).toEqual([djinn]);
  for (const base of [TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING]) {
    expect(openingAnnouncements(game, base)).toEqual([]);
  }
});

it('identifies both characters even for pairs with identical instructions', () => {
  const script = { ...TROUBLE_BREWING, characterIds: ['heretic', 'pithag', 'spy'] };
  const [djinn] = openingAnnouncements(buildGame([]), script);
  expect(djinn?.rules).toHaveLength(2);
  expect(new Set(djinn?.rules).size).toBe(2);
  for (const line of djinn!.rules!) expect(line).toMatch(/Heretic.*(Spy|Pit-Hag)/);
});
