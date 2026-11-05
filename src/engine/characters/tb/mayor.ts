import { aliveCount } from '../../selectors/life';
import type { CharacterModule } from '../types';

/**
 * "If only 3 players live & no execution occurs, your team wins. If you die at night, another
 * player might die instead." Travellers count towards the 3.
 */
export const mayor: CharacterModule = {
  id: 'mayor',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const alive = aliveCount(ctx.state, { travellers: true });
    if (alive > 4 || ctx.executionToday) return [];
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
