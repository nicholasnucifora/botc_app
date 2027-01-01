import { expect, it } from 'vitest';
import { BAD_MOON_RISING } from '../../../data/scripts';
import { buildGame, until } from '../../../engine/testing/builders';
import { outcomeHint, preview } from './dayActions';

it('explains the delayed Moonchild result in the private seat shortcuts', () => {
  const state = buildGame(
    [
      ['Ann', 'moonchild'],
      ['Ben', 'professor'],
      ['Cat', 'po'],
      ['Dan', 'godfather'],
      ['Eve', 'gambler'],
    ],
    [
      ...until({ kind: 'night', night: 2 }),
      { type: 'PlayerDied', playerId: 'ann', cause: 'demon' },
      { type: 'DawnReached', night: 2 },
    ],
    BAD_MOON_RISING.id,
  );
  const hint = (id: string) =>
    outcomeHint(state, preview(state, { kind: 'moonchild', actorId: 'ann' }, id));
  expect(hint('ben')).toBe('Good · check for a death tonight');
  expect(hint('cat')).toBe('Evil · safe from the Moonchild');
});
