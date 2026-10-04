import { seatedPlayers } from '../../selectors/players';
import { adjacentPairs } from '../../selectors/seating';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { possibleAlignments } from '../../selectors/registration';
import type { CharacterModule } from '../types';

/**
 * "You start knowing how many pairs of evil players there are." Neighbouring evil players form
 * pairs around the circle: 3 in a row is 2 pairs. Travellers count.
 */
export const chef: CharacterModule = {
  id: 'chef',
  night: {
    kind: 'number',
    prompt: 'Pairs of evil players sitting next to each other',
    // Each pair needs 2 evil players: at most one pair per player who could register as evil.
    max: (ctx) =>
      seatedPlayers(ctx.state).filter((p) => possibleAlignments(ctx.state, p).includes('evil'))
        .length,
    answer(ctx) {
      if (!ctx.sober) return { truth: null, options: [] };
      const players = seatedPlayers(ctx.state);
      const pairs = adjacentPairs(ctx.state.seating);
      const scenarios = alignmentScenarios(ctx.state, players, ctx.label);
      return countAnswer(
        scenarios,
        (evil) => pairs.filter(([a, b]) => evil.has(a) && evil.has(b)).length,
      );
    },
  },
};
