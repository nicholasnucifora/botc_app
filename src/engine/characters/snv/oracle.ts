import type { Highlight, NightContext } from '../../night/behaviour';
import { inform, numberSuggestions } from '../../night/answers';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { seatedPlayers } from '../../selectors/players';
import { possibleAlignments } from '../../selectors/registration';
import type { CharacterModule } from '../types';

const dead = (ctx: NightContext) => seatedPlayers(ctx.state).filter((p) => !p.alive);

/**
 * "Each night*, you learn how many dead players are evil." Current alignment counts (evil
 * Travellers, players turned evil), not the token's colour.
 */
export const oracle: CharacterModule = {
  id: 'oracle',
  night: {
    kind: 'number',
    prompt: 'How many dead players are evil',
    max: (ctx) => dead(ctx).length,
    highlights: (ctx) =>
      dead(ctx).flatMap((p): Highlight[] => {
        const could = possibleAlignments(ctx.state, p);
        if (could[0] === 'evil') return [{ playerId: p.id, tone: 'evil', label: 'Dead & evil' }];
        return could.includes('evil')
          ? [{ playerId: p.id, tone: 'info', label: 'Might register as evil' }]
          : [];
      }),
    answer(ctx) {
      const players = dead(ctx);
      const scenarios = alignmentScenarios(ctx.state, players, ctx.label);
      const answer = countAnswer(scenarios, (evil) => players.filter((p) => evil.has(p.id)).length);
      return inform(ctx, answer, numberSuggestions(players.length));
    },
  },
};
