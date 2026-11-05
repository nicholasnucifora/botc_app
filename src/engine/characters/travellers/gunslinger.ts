import type { CharacterModule } from '../types';

/** "Each day, after the 1st vote has been tallied, you may choose a player that voted: they die." */
export const gunslinger: CharacterModule = {
  id: 'gunslinger',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      text: `${ctx.label(ctx.player.id)} is the Gunslinger: after the first vote is tallied, they may choose a player who voted, who dies.`,
    },
  ],
};
