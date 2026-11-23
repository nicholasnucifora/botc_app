import { describe, expect, it } from 'vitest';
import { buildGame } from '../testing/builders';
import {
  characterMark,
  noteText,
  partsOf,
  playerMark,
  playersIn,
  playerWithRoleMark,
} from './note';

describe('players and characters in notes written as text', () => {
  const state = buildGame([
    ['Mia', 'chef'],
    ['Rex', 'recluse'],
  ]);

  it('come apart into players (with or without their icon) and characters', () => {
    const text = `Red herring: ${playerMark('mia')}, maybe ${playerWithRoleMark('rex')} (${characterMark('imp')}).`;
    expect(partsOf(text)).toEqual([
      'Red herring: ',
      { player: 'mia' },
      ', maybe ',
      { player: 'rex', role: true },
      ' (',
      { character: 'imp' },
      ').',
    ]);
    expect(noteText(partsOf(text), state)).toBe('Red herring: Mia, maybe Rex (Imp).');
  });

  it('plain words stay as they are', () => {
    expect(partsOf('Everyone closes their eyes.')).toEqual(['Everyone closes their eyes.']);
  });
});

describe("players' names in messages", () => {
  const state = buildGame([
    ['Mia', 'chef'],
    ['Ben', 'empath'],
    ['Mia', 'imp'],
    ['Edward', 'monk'],
    ['Ed', 'poisoner'],
  ]);

  it('each name becomes that player, as whole words', () => {
    expect(playersIn('Ben is poisoned tonight. Edward is safe; Ed, Ben.', state)).toEqual([
      { player: 'ben' },
      ' is poisoned tonight. ',
      { player: 'edward' },
      ' is safe; ',
      { player: 'ed' },
      ', ',
      { player: 'ben' },
      '.',
    ]);
    // Not inside other words.
    expect(playersIn('Benjamin was executed.', state)).toEqual(['Benjamin was executed.']);
  });

  it('two players with the same name: the seat says which, and without it, nobody', () => {
    expect(playersIn('Mia (seat 3) dies.', state)).toEqual([{ player: 'mia-3' }, ' dies.']);
    expect(playersIn('Mia dies.', state)).toEqual(['Mia dies.']);
  });
});
