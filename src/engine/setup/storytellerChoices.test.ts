import { expect, it } from 'vitest';
import { CHARACTERS } from '../../data/characters';
import { isManualExtra } from './jinxes';
import { buildGame, apply, until } from '../testing/builders';
import { storytellerGroups, canAddExtra } from './storytellerChoices';

const all = CHARACTERS.filter(
  (c) => (c.team === 'fabled' || c.team === 'loric') && isManualExtra(c.id),
);
const setup = buildGame([
  ['Eve', 'imp'],
  ['Ben', 'soldier'],
]);
const day = apply(setup, ...until({ kind: 'day', day: 1 }));

it('gives each optional character one quick reason in both orders, keeping the Djinn automatic', () => {
  for (const live of [true, false]) {
    const groups = storytellerGroups(live);
    expect(new Set(groups.map((g) => g.title)).size).toBe(groups.length);
    const picks = groups.flatMap((g) => g.items);
    expect(picks.map((p) => p.character.id).sort()).toEqual(all.map((c) => c.id).sort());
    for (const { hint } of picks) {
      expect(hint.trim().length).toBeGreaterThan(0);
      expect(hint.length).toBeLessThanOrEqual(70);
    }
  }
});

it('puts the four mid-game tools first and prioritises the group and deal while preparing', () => {
  const live = storytellerGroups(true);
  expect(
    live.filter((g) => g.duringPlay).flatMap((g) => g.items.map((p) => p.character.id)),
  ).toEqual(['fiddler', 'doomsayer', 'hellslibrarian', 'ferryman']);
  expect(live[0]!.items[0]!.hint).toContain('You call');
  expect(storytellerGroups(false)[0]!.duringPlay).toBe(false);
});

it('keeps the Loric, Revolutionary and Deus ex Fiasco at setup, preserving earlier games and flexible Fabled choices', () => {
  for (const c of all) {
    expect(canAddExtra(setup, c.id)).toBe(true);
    expect(canAddExtra(day, c.id)).toBe(
      c.team === 'fabled' && c.id !== 'deusexfiasco' && c.id !== 'revolutionary',
    );
  }
  expect(canAddExtra(setup, 'djinn')).toBe(false);
  const old = apply(day, { type: 'StorytellerCharacterAdded', characterId: 'bigwig' });
  expect(old.storytellerCharacters).toContain('bigwig');
  expect(
    apply(old, { type: 'StorytellerCharacterRemoved', characterId: 'bigwig' })
      .storytellerCharacters,
  ).not.toContain('bigwig');
});
