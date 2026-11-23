import { describe, expect, it } from 'vitest';
import { buildGame } from '../testing/builders';
import { playerLabel } from './players';

describe('naming players in messages', () => {
  it('just the name, unless two players share it: then the seat too', () => {
    const state = buildGame([
      ['Mia', 'chef'],
      ['Ben', 'empath'],
      ['mia', 'imp'],
    ]);
    expect(playerLabel(state, 'ben')).toBe('Ben');
    expect(playerLabel(state, 'mia')).toBe('Mia (seat 1)');
    expect(playerLabel(state, 'mia-3')).toBe('mia (seat 3)');
  });
});
