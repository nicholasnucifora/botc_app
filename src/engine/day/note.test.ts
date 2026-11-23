import { describe, expect, it } from 'vitest';
import { buildGame } from '../testing/builders';
import { characterMark, noteText, partsOf, playerMark, playerWithRoleMark } from './note';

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
