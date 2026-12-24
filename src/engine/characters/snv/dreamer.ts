import { characterAnswer } from '../../night/characterInfo';
import { inform } from '../../night/answers';
import { characterSummary, isTraveller } from '../../selectors/players';
import type { CharacterModule } from '../types';

/**
 * "Each night, choose a player (not yourself or Travellers): you learn 1 good & 1 evil
 * character, 1 of which is correct." The good token is a Townsfolk or Outsider and the evil one
 * a Minion or Demon. A Philosopher shows as the Philosopher.
 */
export const dreamer: CharacterModule = {
  id: 'dreamer',
  night: {
    kind: 'choose',
    prompt: 'Choose a player (not yourself, not a Traveller). You learn 2 characters.',
    count: 1,
    allowSelf: false,
    givesInfo: true,
    canChoose: (ctx, id) => !isTraveller(ctx.state.players[id]!),
    chooseHint: "You can't choose yourself or Travellers.",
    resolve(ctx, [targetId]) {
      const target = ctx.state.players[targetId!]!;
      return {
        summary: ctx.revolutionary
          ? `${ctx.actor.name} chose ${ctx.label(target.id)}.`
          : `${ctx.actor.name} chose ${ctx.label(target.id)}, the ${characterSummary(target)}.`,
        events: [],
        // As with the Undertaker, registration can supply the correct token.
        // A compulsory false pair still excludes the actual character.
        pair:
          ctx.falseInfo || ctx.fibbin || ctx.knavesLie
            ? inform(ctx, { truth: target.characterId, options: [] }, () => [])
            : characterAnswer(ctx, target),
      };
    },
  },
};
