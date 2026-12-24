import type { Highlight, NightContext } from '../../night/behaviour';
import { inform, numberSuggestions } from '../../night/answers';
import { alignmentScenarios, countAnswer } from '../../night/scenarios';
import { seatedPlayers } from '../../selectors/players';
import { registersAlive } from '../../selectors/status';
import { possibleAlignments } from '../../selectors/registration';
import type { CharacterModule } from '../types';

const dead = (ctx: NightContext) =>
  seatedPlayers(ctx.state).filter((p) => !registersAlive(ctx.state, p));

/**
 * "Each night*, you learn how many dead players are evil." Current alignment counts (evil
 * Travellers, players turned evil), not the token's colour.
 */
// When there are no dead players, zero is true. Vortox, Fibbin and a lying
// Storyteller still need a selectable wrong number.
const maxDead = (ctx: NightContext) =>
  Math.max(dead(ctx).length, ctx.falseInfo || ctx.fibbin || ctx.knavesLie || !ctx.sober ? 1 : 0);
export const oracle: CharacterModule = {
  id: 'oracle',
  night: {
    kind: 'number',
    prompt: 'How many dead players are evil',
    max: maxDead,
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
      return inform(ctx, answer, numberSuggestions(maxDead(ctx)));
    },
  },
};
