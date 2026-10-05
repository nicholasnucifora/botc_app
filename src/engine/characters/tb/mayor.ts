import type { CharacterModule } from '../types';

/**
 * "If only 3 players live & no execution occurs, your team wins. If you die at night, another
 * player might die instead." Travellers count towards the 3.
 */
export const mayor: CharacterModule = {
  id: 'mayor',
  dayNotices(ctx) {
    const alive = Object.values(ctx.state.players).filter((p) => p.alive).length;
    if (alive > 4) return [];
    const who = ctx.label(ctx.player.id);
    return [
      ctx.sober
        ? {
            tone: 'warning',
            text: `${who} is the Mayor: if only 3 players are alive and nobody is executed today, good wins. ${alive} alive now (Travellers count).`,
          }
        : {
            tone: 'info',
            text: `${who} ${ctx.is} the Mayor, but ${ctx.impairment}: no Mayor win today.`,
          },
    ];
  },
};
