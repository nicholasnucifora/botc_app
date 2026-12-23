import { characterAnswer } from '../../night/characterInfo';
import { deathsDuring } from '../../selectors/life';
import { characterSummary } from '../../selectors/players';
import type { CharacterModule } from '../types';

/** "If you die at night, you are woken to choose a player: you learn their character." */
export const ravenkeeper: CharacterModule = {
  id: 'ravenkeeper',
  // Only the night they die (by the Demon or the Mayor's bounce). Execution doesn't count.
  wakes: ({ state, player, night }) =>
    !player.alive &&
    deathsDuring(state, { kind: 'night', night }).findLast((d) => d.playerId === player.id)
      ?.ravenkeeper === true,
  night: {
    kind: 'choose',
    prompt: 'You died tonight. Choose a player: you learn their character.',
    count: 1,
    allowSelf: true,
    givesInfo: true,
    notices: (ctx) => [
      { tone: 'info', text: `${ctx.actor.name} died tonight, so they wake to choose a player.` },
    ],
    resolve(ctx, [targetId]) {
      const target = ctx.state.players[targetId!]!;
      return {
        summary: `${ctx.actor.name} chose ${ctx.label(target.id)}, the ${characterSummary(target)}.`,
        events: [],
        character: characterAnswer(ctx, target),
      };
    },
  },
};
