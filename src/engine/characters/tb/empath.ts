import type { NightContext } from '../../night/behaviour';
import { inform, numberSuggestions } from '../../night/answers';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { possibleAlignments } from '../../selectors/registration';
import { registersAlive } from '../../selectors/status';
import { aliveNeighbours } from '../../selectors/seating';
import type { CharacterModule } from '../types';

/** The nearest alive player on each side, skipping the dead (one entry if they're the same). */
function neighboursOf(ctx: NightContext) {
  const { state, actor } = ctx;
  const { counterclockwise, clockwise } = aliveNeighbours(state.seating, actor.id, (id) =>
    registersAlive(state, state.players[id]!),
  );
  return [...new Set([counterclockwise, clockwise])]
    .filter((id): id is string => id !== null)
    .map((id) => state.players[id]!);
}

/** "Each night, you learn how many of your 2 alive neighbors are evil." */
export const empath: CharacterModule = {
  id: 'empath',
  night: {
    kind: 'number',
    prompt: 'How many of your 2 alive neighbours are evil',
    max: (ctx) => neighboursOf(ctx).length,
    notices(ctx) {
      const names = neighboursOf(ctx).map((p) => ctx.label(p.id));
      return [{ tone: 'info', text: `Alive neighbours: ${names.join(' and ')}.` }];
    },
    highlights: (ctx) =>
      neighboursOf(ctx).map((p) => {
        const could = possibleAlignments(ctx.state, p);
        return could.length > 1
          ? {
              playerId: p.id,
              tone: 'redherring' as const,
              label: `Neighbour who might register as ${could[1]}`,
            }
          : { playerId: p.id, tone: 'neighbour' as const, label: 'Alive neighbour' };
      }),
    answer(ctx) {
      const neighbours = neighboursOf(ctx);
      const scenarios = alignmentScenarios(ctx.state, neighbours, ctx.label);
      const answer = countAnswer(
        scenarios,
        (evil) => neighbours.filter((p) => evil.has(p.id)).length,
      );
      return inform(ctx, answer, numberSuggestions(neighbours.length));
    },
  },
};
