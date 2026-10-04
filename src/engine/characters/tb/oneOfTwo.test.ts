import { describe, expect, it } from 'vitest';
import { buildGame, type SeatSpec } from '../../testing/builders';
import { investigatorRules } from './investigator';
import { librarianRules } from './librarian';
import { suggestOneOfTwo } from './oneOfTwo';
import { washerwomanRules } from './washerwoman';

const seats: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'poisoner'],
  ['Ben', 'washerwoman'],
  ['Mia', 'chef'],
  ['Sam', 'investigator'],
];

describe('suggestOneOfTwo (true info for sober holders)', () => {
  it('always includes a real player of the right type and a different second player', () => {
    const state = buildGame(seats);
    for (let i = 0; i < 50; i++) {
      const info = suggestOneOfTwo(state, washerwomanRules)!;
      const [a, b] = info.playerIds;
      expect(a).not.toBe(b);
      expect(info.playerIds).not.toContain('ben');
      const right = info.playerIds.find(
        (id) => state.players[id]!.characterId === info.shownCharacterId,
      );
      expect(right).toBeDefined();
      expect(['chef', 'investigator']).toContain(info.shownCharacterId);
    }
  });

  it('suggests a Minion to the Investigator', () => {
    const info = suggestOneOfTwo(buildGame(seats), investigatorRules)!;
    expect(info.shownCharacterId).toBe('poisoner');
    expect(info.playerIds).toContain('alex');
  });

  it('suggests "0" to a Librarian when no Outsiders are in play', () => {
    const state = buildGame(seats.map((s) => (s[0] === 'Ben' ? ['Ben', 'librarian'] : s)));
    expect(suggestOneOfTwo(state, librarianRules)).toEqual({
      shownCharacterId: null,
      playerIds: [],
    });
  });

  it('never suggests anything for the Drunk', () => {
    const state = buildGame(
      seats.map((s) => (s[0] === 'Ben' ? ['Ben', 'drunk', 'washerwoman'] : s)),
    );
    expect(suggestOneOfTwo(state, washerwomanRules)).toBeNull();
  });
});
