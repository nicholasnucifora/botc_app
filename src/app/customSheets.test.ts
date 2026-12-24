import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { newGame } from './gameLog';
import { readSavedGame, savedScript } from './persistence/saveFormat';
import { replay } from '../engine/reducer';
import { seatEvents, until } from '../engine/testing/builders';
import { tracksNominations } from '../engine/day/nominations';
import { buildNightPlan } from '../engine/night/plan';
import { gameScript, validSupplement, withSupplement } from '../engine/setup/bootlegger';
import { publicJinxes } from '../engine/setup/jinxes';
const sheet = {
  id: 'custom-' + 'c'.repeat(32),
  name: 'Ravens & Violets',
  characterIds: [...TROUBLE_BREWING.characterIds, 'flowergirl', 'sage', 'gambler', 'zombuul'],
};

it('keeps the sheet through a reload and uses it to run the mixed night, public nominations and jinxes', () => {
  const created = newGame('g', sheet, '2026-11-01', [
    ...seatEvents([
      ['Lee', 'poisoner'],
      ['Jade', 'gambler'],
      ['Mia', 'flowergirl'],
      ['Max', 'imp'],
      ['Elle', 'empath'],
      ['Bob', 'butcher', 'good'],
    ]).slice(1),
    ...until({ kind: 'night', night: 2 }),
  ]);
  const game = readSavedGame(JSON.parse(JSON.stringify(created)));
  const state = replay(game.events.map((e) => e.event));
  expect(gameScript(state)).toEqual(sheet);
  expect(savedScript(game)).toEqual(sheet);
  expect(tracksNominations(state)).toBe(true);
  expect(
    publicJinxes(gameScript(state)).some(
      (p) => [p.first.id, p.second.id].sort().join() === 'recluse,sage',
    ),
  ).toBe(true);
  const steps = buildNightPlan(state, gameScript(state), 2).map((s) => s.characterId);
  expect(steps).toEqual(expect.arrayContaining(['poisoner', 'imp', 'flowergirl', 'gambler']));
  const extra = { characterIds: ['artist'], rules: [] };
  const extended = withSupplement(sheet, extra);
  expect(validSupplement(sheet.id, extra, extended)).toBe(true);
  expect(validSupplement(sheet.id, { ...extra, characterIds: ['sage'] }, sheet)).toBe(false);
  expect(sheet.characterIds).not.toContain('artist');
  expect(() => readSavedGame({ ...created, scriptId: TROUBLE_BREWING.id })).toThrow();
  expect(() => readSavedGame(newGame('g', sheet.id, 'now'))).toThrow();
});
