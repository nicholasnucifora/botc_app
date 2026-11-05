import type { CharacterModule } from '../types';

/**
 * "You must use a vote token to vote. If a dead player gives you theirs, you learn their
 * alignment. You are sober & healthy."
 */
export const beggar: CharacterModule = {
  id: 'beggar',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      text: `${ctx.label(ctx.player.id)} is the Beggar: they must be given a vote token to vote. If a dead player gives them theirs, they learn that player's alignment.`,
    },
  ],
};
