import type { CharacterModule } from '../types';

/** "If you die by execution, your team loses." */
export const saint: CharacterModule = {
  id: 'saint',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (ctx.executionToday) return [];
    const who = ctx.label(ctx.player.id);
    return [
      ctx.sober
        ? { tone: 'warning', text: `${who} is the Saint: if they're executed, evil wins.` }
        : {
            tone: 'info',
            text: `${who} is the Saint, but ${ctx.impairment}: executing them today doesn't lose the game.`,
          },
    ];
  },
};
