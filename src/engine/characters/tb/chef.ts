import type { Highlight, NightContext } from '../../night/behaviour';
import { seatedPlayers } from '../../selectors/players';
import { adjacentPairs } from '../../selectors/seating';
import { inform, numberSuggestions } from '../../night/answers';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { possibleAlignments } from '../../selectors/registration';
import type { CharacterModule } from '../types';

function max(ctx: NightContext): number {
  return seatedPlayers(ctx.state).filter((p) => possibleAlignments(ctx.state, p).includes('evil'))
    .length;
}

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
    highlights: (ctx) =>
      seatedPlayers(ctx.state).flatMap((p): Highlight[] => {
        const could = possibleAlignments(ctx.state, p);
        if (could[0] === 'evil') return [{ playerId: p.id, tone: 'evil', label: 'Evil' }];
        return could.includes('evil')
          ? [{ playerId: p.id, tone: 'info', label: 'Might register as evil' }]
          : [];
      }),
    max,
    answer(ctx) {
      const players = seatedPlayers(ctx.state);
      const pairs = adjacentPairs(ctx.state.seating);
      const scenarios = alignmentScenarios(ctx.state, players, ctx.label);
      const answer = countAnswer(
        scenarios,
        (evil) => pairs.filter(([a, b]) => evil.has(a) && evil.has(b)).length,
      );
      // Each neighbouring pair is a separate registration. A Recluse can count
      // on only one side. Keep the simpler whole-player explanations where possible.
      const flexible = pairs.filter(([a, b]) =>
        [a, b].every((id) =>
          possibleAlignments(ctx.state, ctx.state.players[id]!).includes('evil'),
        ),
      );
      const fixed = flexible.filter((pair) =>
        pair.every((id) => !possibleAlignments(ctx.state, ctx.state.players[id]!).includes('good')),
      );
      const optional = flexible.filter((pair) => !fixed.includes(pair));
      for (let n = fixed.length + 1; n < flexible.length; n++) {
        if (n === answer.truth || answer.options.some((o) => o.value === n)) continue;
        const counted = optional
          .slice(0, n - fixed.length)
          .map(([a, b]) => ctx.label(a) + ' and ' + ctx.label(b));
        answer.options.push({
          value: n,
          reason: `If you count ${counted.join(', ')} together and skip the other uncertain pairs`,
        });
      }
      return inform(ctx, answer, numberSuggestions(max(ctx)));
    },
  },
};
